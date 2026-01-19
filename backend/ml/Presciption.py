# backend/ml/prescription_extractor.py
import os
import re
import cv2
import numpy as np
from PIL import Image
import pytesseract
from pytesseract import Output
from difflib import get_close_matches
import requests 
from typing import List, Dict, Any, Optional
import json
from datetime import datetime

class EnhancedPrescriptionExtractor:
    def __init__(self):
        # Medicine regex patterns (from your code)
        self.medicine_patterns = [
            r'(?i)(\b(?:digoxin|azithromycin|paracetamol|ibuprofen|amoxicillin|aspirin|atorvastatin|lisinopril|metformin|amlodipine|omeprazole|simvastatin)\b)[\s\/\-:,]*?(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml))?',
            r'(?i)([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\s*(?:-|:|\()\s*(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml)\s*\/?\s*(?:ml|tab|cap)?)',
            r'(?i)([A-Za-z][A-Za-z0-9\-\s]{2,})\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml))',
        ]

        # Medicine whitelist for fuzzy matching with default timing
        self.medicine_default_timing = {
            'digoxin': 'morning, before food',
            'diazepam': 'as needed for anxiety',
            'diltiazem': 'twice daily, with food',
            'diclofenac': 'twice daily, after food',
            'doxycycline': 'twice daily, before food',
            'amoxicillin': 'thrice daily, after food',
            'paracetamol': 'every 4-6 hours as needed, after food',
            'ibuprofen': 'thrice daily, after food',
            'omeprazole': 'once daily, before food',
            'aspirin': 'once daily, after food',
            'metformin': 'twice daily, with food',
            'amlodipine': 'once daily',
            'atorvastatin': 'once daily, at night',
            'simvastatin': 'once daily, at night',
            'lisinopril': 'once daily',
            'azithromycin': 'once daily, after food'
        }

        # Timing patterns
        self.timing_patterns = {
            'morning': r'(?i)\b(morning|am|morn|breakfast|mane)\b',
            'afternoon': r'(?i)\b(afternoon|noon|pm|lunch|post meridiem)\b',
            'night': r'(?i)\b(night|evening|pm|dinner|bedtime|nocte)\b',
            'before_food': r'(?i)\b(before\s*(?:meal|food)|ac|empty stomach|empty\s*stomach|ante cibum)\b',
            'after_food': r'(?i)\b(after\s*(?:meal|food)|pc|with\s*food|with\s*meal|post cibum)\b',
            'once_daily': r'(?i)\b(once daily|once a day|q\.?d\.?|quaque die)\b',
            'twice_daily': r'(?i)\b(twice daily|twice a day|b\.?i\.?d\.?|bis in die)\b',
            'thrice_daily': r'(?i)\b(thrice daily|three times a day|t\.?i\.?d\.?|ter in die)\b'
        }

    def preprocess_image(self, image_path: str) -> Optional[Image.Image]:
        """Enhanced image preprocessing for better OCR results."""
        try:
            img = cv2.imread(image_path)
            if img is None:
                return None
            
            # Convert to grayscale
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            
            # Resize for better processing
            height, width = gray.shape
            if max(height, width) > 2000:
                scale = 2000 / max(height, width)
                new_width = int(width * scale)
                new_height = int(height * scale)
                gray = cv2.resize(gray, (new_width, new_height), interpolation=cv2.INTER_AREA)
            
            # Apply noise reduction
            denoised = cv2.medianBlur(gray, 3)
            
            # Apply adaptive thresholding
            thresh = cv2.adaptiveThreshold(denoised, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
                                         cv2.THRESH_BINARY, 11, 2)
            
            # Apply dilation to make text more visible
            kernel = np.ones((1, 1), np.uint8)
            dilated = cv2.dilate(thresh, kernel, iterations=1)
            
            return Image.fromarray(dilated)
            
        except Exception as e:
            print(f"Error in preprocessing: {e}")
            try:
                return Image.open(image_path)
            except:
                return None

    def ocr_text_with_conf(self, pil_image: Image.Image, min_conf: int = 30) -> tuple:
        """OCR with multiple configuration attempts for better results."""
        if pil_image is None:
            return "", []
        
        # Try different configurations
        configs = [
            '--oem 3 --psm 6',  # Uniform block of text
            '--oem 3 --psm 4',  # Single column of text
            '--oem 3 --psm 8',  # Single word
            '--oem 3 --psm 11', # Sparse text
        ]
        
        best_text = ""
        best_words_conf = []
        
        for config in configs:
            try:
                data = pytesseract.image_to_data(pil_image, lang='eng', config=config, output_type=Output.DICT)
                
                words_conf = []
                assembled = []
                n_boxes = len(data['text'])
                
                for i in range(n_boxes):
                    word = data['text'][i].strip()
                    if not word:
                        continue
                    try:
                        conf = float(data['conf'][i])
                    except:
                        conf = -1.0
                    if conf >= min_conf and len(word) > 1:
                        assembled.append(word)
                        words_conf.append((word, conf))
                
                current_text = " ".join(assembled)
                if len(current_text) > len(best_text):
                    best_text = current_text
                    best_words_conf = words_conf
                    
            except Exception as e:
                continue
                
        return best_text, best_words_conf

    def fuzzy_map_to_drug(self, token: str, cutoff: float = 0.6) -> Optional[str]:
        token = token.lower()
        matches = get_close_matches(token, list(self.medicine_default_timing.keys()), n=1, cutoff=cutoff)
        return matches[0] if matches else None

    def extract_timing_info(self, text: str, medicine_name: str) -> Dict[str, Any]:
        """Extract timing information for a specific medicine."""
        timing_info = {
            'morning': False,
            'afternoon': False,
            'night': False,
            'before_food': False,
            'after_food': False,
            'frequency': '',
            'custom_instructions': ''
        }
        
        # Find the medicine in the text
        med_match = re.search(re.escape(medicine_name), text, re.IGNORECASE)
        if not med_match:
            return timing_info
        
        # Look at text around the medicine with more context
        start = max(0, med_match.start() - 100)
        end = min(len(text), med_match.end() + 200)
        context = text[start:end]
        
        # Check for each timing pattern
        for timing_type, pattern in self.timing_patterns.items():
            if re.search(pattern, context, re.IGNORECASE):
                if timing_type in ['once_daily', 'twice_daily', 'thrice_daily']:
                    timing_info['frequency'] = timing_type.replace('_', ' ')
                else:
                    timing_info[timing_type] = True
        
        # Look for custom instructions
        instruction_patterns = [
            r'(?i)(take\s+\d+\s*(?:tablet|tab|pill|capsule|cap|ml)\s*(?:daily|a day))',
            r'(?i)(\d+\s*times?\s*(?:a|per)\s*day)',
            r'(?i)(every\s*\d+\s*hours?)',
            r'(?i)(as\s+needed|as\s+required|when\s+necessary)',
        ]
        
        for pattern in instruction_patterns:
            match = re.search(pattern, context, re.IGNORECASE)
            if match:
                timing_info['custom_instructions'] = match.group(0)
                break
        
        return timing_info

    def format_timing_output(self, timing_info: Dict[str, Any], medicine_name: str) -> str:
        """Format timing information into human-readable string."""
        parts = []
        
        # If we found specific timing instructions
        if (timing_info['morning'] or timing_info['afternoon'] or timing_info['night'] or 
            timing_info['before_food'] or timing_info['after_food'] or timing_info['frequency'] or 
            timing_info['custom_instructions']):
            
            # Time of day
            times = []
            if timing_info['morning']:
                times.append('morning')
            if timing_info['afternoon']:
                times.append('afternoon')
            if timing_info['night']:
                times.append('night')
            
            if times:
                parts.append(f"{', '.join(times)}")
            
            # Food relation
            if timing_info['before_food']:
                parts.append('before food')
            elif timing_info['after_food']:
                parts.append('after food')
            
            # Frequency
            if timing_info['frequency']:
                parts.append(timing_info['frequency'])
            
            # Custom instructions
            if timing_info['custom_instructions']:
                parts.append(timing_info['custom_instructions'])
            
            return ', '.join(parts)
        else:
            # Use default timing based on medicine type
            medicine_lower = medicine_name.lower()
            
            # Check for exact match
            for med, timing in self.medicine_default_timing.items():
                if med.lower() == medicine_lower:
                    return timing
            
            # Check for partial match
            for med, timing in self.medicine_default_timing.items():
                if med.lower() in medicine_lower or medicine_lower in med.lower():
                    return timing
            
            # Category rules fallback
            if any(keyword in medicine_lower for keyword in ['stat', 'statin', 'atorva', 'simva']):
                return 'once daily, at night'
            elif any(keyword in medicine_lower for keyword in ['pain', 'ache', 'paracetamol', 'ibuprofen']):
                return 'as needed, after food'
            elif any(keyword in medicine_lower for keyword in ['antibiotic', 'amox', 'azithro', 'doxy']):
                return 'twice daily, after food'
            elif any(keyword in medicine_lower for keyword in ['blood pressure', 'bp', 'amlodipine', 'lisinopril']):
                return 'once daily'
            elif any(keyword in medicine_lower for keyword in ['diabetes', 'metformin', 'glucose']):
                return 'twice daily, with food'
            elif any(keyword in medicine_lower for keyword in ['acid', 'omeprazole', 'antacid']):
                return 'once daily, before food'
            
            return 'Take as directed'

    def extract_medication_info(self, text: str, words_conf: List[tuple]) -> List[Dict[str, Any]]:
        meds = []

        # Regex-based extraction
        for pattern in self.medicine_patterns:
            for match in re.finditer(pattern, text):
                name, dose = None, None
                if match.lastindex:
                    if match.lastindex >= 1:
                        name = match.group(1).strip()
                    if match.lastindex >= 2:
                        dose = match.group(2).strip()
                if name and len(name) > 2:
                    # Extract timing information for this medicine
                    timing_info = self.extract_timing_info(text, name)
                    timing_str = self.format_timing_output(timing_info, name)
                    
                    meds.append({
                        'medicine': name, 
                        'dosage': dose if dose else '',
                        'timing': timing_str,
                        'timing_source': 'extracted' if any(timing_info.values()) else 'default'
                    })

        # Fuzzy match fallback with context
        for word, conf in words_conf:
            if conf > 60:  # Only use high confidence words
                match = self.fuzzy_map_to_drug(word)
                if match and not any(m['medicine'].lower() == match for m in meds):
                    timing_info = self.extract_timing_info(text, match)
                    timing_str = self.format_timing_output(timing_info, match)
                    
                    meds.append({
                        'medicine': match, 
                        'dosage': '',
                        'timing': timing_str,
                        'timing_source': 'extracted' if any(timing_info.values()) else 'default'
                    })

        return meds

    def process_prescription(self, image_path: str) -> List[Dict[str, Any]]:
        """Process a single prescription image and extract medicine information."""
        print(f"📋 Processing prescription: {image_path}")
        
        try:
            # Preprocess image
            preprocessed = self.preprocess_image(image_path)
            if preprocessed is None:
                print("❌ Failed to preprocess image")
                return []
            
            # Extract text with OCR
            text, words_conf = self.ocr_text_with_conf(preprocessed, min_conf=30)
            
            if not text:
                print("❌ No text extracted from image")
                return []
            
            print(f"📝 Extracted text: {text[:200]}...")
            
            # Extract medication information
            medications = self.extract_medication_info(text, words_conf)
            
            print(f"✅ Found {len(medications)} medications")
            for med in medications:
                print(f"   - {med['medicine']}: {med['dosage']} ({med['timing']})")
            
            return medications
            
        except Exception as e:
            print(f"❌ Error processing prescription: {e}")
            import traceback
            traceback.print_exc()
            return []