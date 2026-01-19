# backend/main.py
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import uvicorn
import os
import json
from datetime import datetime
from pathlib import Path
import shutil

# Import our OCR modules
from ml.prescription_extractor import EnhancedPrescriptionExtractor
from ml.medicine_extractor import MedicineImageExtractor
from ml.matcher import MedicineMatcher

# Create directories
UPLOAD_DIR = Path("data/uploads")
PROCESSED_DIR = Path("static/processed")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

# Initialize extractors
prescription_extractor = EnhancedPrescriptionExtractor()
medicine_extractor = MedicineImageExtractor()
medicine_matcher = MedicineMatcher()

app = FastAPI(
    title="Medicine Reminder API",
    description="Backend API for medicine detection and reminder management",
    version="1.0.0"
)

# Configure CORS for Expo
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic Models
class Medicine(BaseModel):
    name: str
    dosage: str
    timing: str
    frequency: str = "daily"
    instructions: Optional[str] = None

class ReminderRequest(BaseModel):
    medicine: str
    dosage: str
    schedule_type: str
    meal_timing: Optional[Dict[str, bool]] = None
    custom_times: Optional[List[str]] = None
    food_relation: str = "after"
    frequency: str = "daily"
    enabled: bool = True

class ComparisonRequest(BaseModel):
    prescription_medicine: str
    image_medicine: str

@app.get("/")
async def root():
    return {
        "status": "online",
        "service": "Medicine Reminder API",
        "version": "1.0.0",
        "timestamp": datetime.now().isoformat(),
        "ocr_engines": {
            "prescription": "Enhanced OCR with timing extraction",
            "medicine": "Medicine name extraction with corrections"
        }
    }

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "ocr_available": True
    }

@app.post("/upload")
async def upload_image(
    file: UploadFile = File(...),
    type: str = "prescription"
):
    """
    Upload and process prescription or medicine image
    """
    try:
        print(f"📤 Received upload: {file.filename}, type: {type}")
        
        # Validate file type
        allowed_types = ["image/jpeg", "image/png", "image/jpg", "image/webp"]
        if file.content_type not in allowed_types:
            raise HTTPException(
                status_code=400, 
                detail=f"Invalid file type. Allowed: {', '.join(allowed_types)}"
            )
        
        # Generate unique filename
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"{timestamp}_{file.filename}"
        file_path = UPLOAD_DIR / filename
        
        print(f"💾 Saving file to: {file_path}")
        
        # Save uploaded file
        with open(file_path, "wb") as buffer:
            content = await file.read()
            buffer.write(content)
        
        # Process based on type
        if type == "prescription":
            print("📝 Processing as prescription...")
            # Process prescription using your OCR code
            medications = prescription_extractor.process_prescription(str(file_path))
            
            result = {
                "success": True,
                "message": "Prescription processed successfully",
                "data": {
                    "medicines": [
                        {
                            "medicine": med.get('medicine', 'Unknown'),
                            "dosage": med.get('dosage', 'As directed'),
                            "timing": med.get('timing', 'morning, afternoon, night'),
                            "frequency": "daily",
                            "instructions": f"Take {med.get('dosage', 'As directed')} {med.get('timing', '')}",
                            "timing_source": med.get('timing_source', 'default')
                        }
                        for med in medications
                    ]
                },
                "file_name": file.filename,
                "processed_at": datetime.now().isoformat(),
                "medication_count": len(medications)
            }
            
        elif type == "medicine":
            print("💊 Processing as medicine image...")
            # Process medicine image using your OCR code
            medicine_info = medicine_extractor.extract_from_image(str(file_path))
            
            result = {
                "success": True,
                "message": "Medicine image processed successfully",
                "data": {
                    "medicine_name": medicine_info.get('medicine_name', 'Unknown'),
                    "dosage": medicine_info.get('dosage', ''),
                    "confidence": medicine_info.get('confidence', 'Medium'),
                    "manufacturer": medicine_info.get('manufacturer', ''),
                    "extraction_method": medicine_info.get('extraction_method', 'ocr'),
                    "status": medicine_info.get('status', 'processed')
                },
                "file_name": file.filename,
                "processed_at": datetime.now().isoformat()
            }
            
        else:
            raise HTTPException(status_code=400, detail="Invalid type. Use 'prescription' or 'medicine'")
        
        print(f"✅ Returning result for {file.filename}")
        return JSONResponse(content=result)
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Error processing upload: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Processing error: {str(e)}")

@app.post("/compare")
async def compare_medicines(request: ComparisonRequest):
    """
    Compare medicine names from prescription and image
    """
    try:
        print(f"🔍 Comparing: '{request.prescription_medicine}' vs '{request.image_medicine}'")
        
        # Use the medicine matcher
        match_result = medicine_matcher.compare(
            request.prescription_medicine,
            request.image_medicine
        )
        
        result = {
            "success": True,
            "is_match": match_result["is_match"],
            "prescription_medicine": request.prescription_medicine,
            "image_medicine": request.image_medicine,
            "confidence": match_result["confidence"],
            "match_percentage": match_result["match_percentage"],
            "details": match_result["details"]
        }
        
        print(f"✅ Comparison result: {result['is_match']} ({result['confidence']})")
        return result
        
    except Exception as e:
        print(f"❌ Error comparing medicines: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Comparison error: {str(e)}")

@app.post("/upload/both")
async def upload_both_images(
    prescription: UploadFile = File(...),
    medicine: UploadFile = File(None)
):
    """
    Upload both prescription and medicine images at once and compare
    """
    try:
        print(f"📤 Uploading both images...")
        
        # Save prescription image
        prescription_timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        prescription_filename = f"prescription_{prescription_timestamp}_{prescription.filename}"
        prescription_path = UPLOAD_DIR / prescription_filename
        
        with open(prescription_path, "wb") as buffer:
            content = await prescription.read()
            buffer.write(content)
        
        # Process prescription
        print("📝 Processing prescription...")
        prescription_medications = prescription_extractor.process_prescription(str(prescription_path))
        
        medicine_result = None
        comparison_result = None
        
        # Process medicine image if provided
        if medicine:
            # Save medicine image
            medicine_timestamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
            medicine_filename = f"medicine_{medicine_timestamp}_{medicine.filename}"
            medicine_path = UPLOAD_DIR / medicine_filename
            
            with open(medicine_path, "wb") as buffer:
                content = await medicine.read()
                buffer.write(content)
            
            # Process medicine
            print("💊 Processing medicine image...")
            medicine_result = medicine_extractor.extract_from_image(str(medicine_path))
            
            # Compare if we have both
            if prescription_medications and medicine_result:
                prescription_medicine = prescription_medications[0]['medicine'] if prescription_medications else "Unknown"
                image_medicine = medicine_result.get('medicine_name', 'Unknown')
                
                comparison_result = medicine_matcher.compare(prescription_medicine, image_medicine)
        
        result = {
            "success": True,
            "message": "Images processed successfully",
            "prescription": {
                "medicines": [
                    {
                        "medicine": med.get('medicine', 'Unknown'),
                        "dosage": med.get('dosage', 'As directed'),
                        "timing": med.get('timing', 'morning, afternoon, night'),
                        "instructions": f"Take {med.get('dosage', 'As directed')} {med.get('timing', '')}"
                    }
                    for med in prescription_medications
                ],
                "count": len(prescription_medications)
            },
            "medicine": medicine_result,
            "comparison": comparison_result,
            "processed_at": datetime.now().isoformat()
        }
        
        print(f"✅ Both images processed successfully")
        return JSONResponse(content=result)
        
    except Exception as e:
        print(f"❌ Error processing both images: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Processing error: {str(e)}")

# Keep the rest of your existing endpoints (reminders, etc.)

if __name__ == "__main__":
    print("🚀 Starting Medicine Reminder API with OCR Integration...")
    print(f"📁 Upload directory: {UPLOAD_DIR.absolute()}")
    print(f"📁 Processed directory: {PROCESSED_DIR.absolute()}")
    print(f"🌐 API URL: http://localhost:8000")
    print(f"🔍 Health check: http://localhost:8000/health")
    print(f"📚 API docs: http://localhost:8000/docs")
    print("─" * 50)
    print("OCR Features:")
    print("✅ Prescription extraction with timing detection")
    print("✅ Medicine name extraction with error correction")
    print("✅ Medicine comparison with fuzzy matching")
    print("─" * 50)
    
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )