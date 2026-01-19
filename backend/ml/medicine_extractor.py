# backend/ml/medicine_extractor.py
import pytesseract
from PIL import Image, ImageEnhance
import re
import os
from typing import Dict, Any, Optional

class MedicineImageExtractor:
    def __init__(self):
        # Common medicine corrections dictionary
        self.medicine_corrections = {
            'paracetan': 'paracetamol',
            'paracetam': 'paracetamol',
            'paracetamolol': 'paracetamol',
            'paracitamol': 'paracetamol',
            'parasetamol': 'paracetamol',
            'acetaminophen': 'paracetamol',
            'panadol': 'paracetamol',
            'calpol': 'paracetamol',
            'ibuprofin': 'ibuprofen',
            'amoxcillin': 'amoxicillin',
            'asprin': 'aspirin',
            'cetrizine': 'cetirizine',
            'dicyclomin': 'dicyclomine',
            'diclofenec': 'diclofenac',
            'metformine': 'metformin',
            'omeprazol': 'omeprazole',
            'ranitidin': 'ranitidine',
            'simvastatine': 'simvastatin',
        }
        
        # Known medicine names
        self.known_medicines = [
            'paracetamol', 'ibuprofen', 'amoxicillin', 'aspirin', 'metformin',
            'atorvastatin', 'omeprazole', 'losartan', 'levothyroxine', 'albuterol',
            'sertraline', 'hydrochlorothiazide', 'simvastatin', 'prednisone',
            'metoprolol', 'acetaminophen', 'cetirizine', 'diazepam', 'warfarin',
            'azithromycin', 'cephalexin', 'ciprofloxacin', 'doxycycline', 'erythromycin',
            'penicillin', 'tetracycline', 'vancomycin', 'clindamycin', 'gentamicin'
        ]
        
        # Dosage words to skip
        self.dosage_words = ['tablets', 'tablet', 'mg', 'ml', 'g', 'grams', 'capsules', 
                           'injection', 'syrup', 'cream', 'ointment', 'drops', 'ip', 'usp']

    def clean_and_extract_medicine(self, image_path: str) -> Dict[str, Any]:
        """
        Extract and clean medicine name from a single image.
        Handles OCR errors and returns the most likely correct medicine name.
        """
        try:
            print(f"🔍 Processing medicine image: {image_path}")
            
            # 1. Load and enhance image
            img = Image.open(image_path)
            
            # Enhance for better OCR
            img = img.convert('L')  # Grayscale
            enhancer = ImageEnhance.Contrast(img)
            img = enhancer.enhance(1.5)
            enhancer = ImageEnhance.Sharpness(img)
            img = enhancer.enhance(2.0)
            
            # 2. Extract text with OCR
            custom_config = r'--oem 3 --psm 6'
            text = pytesseract.image_to_string(img, config=custom_config)
            
            # 3. Clean and process text
            text = ' '.join(text.split())  # Remove extra whitespace
            
            print(f"📝 Extracted text: {text}")
            
            text_lower = text.lower()
            
            # 4. Check for known medicine names in the text
            for medicine in self.known_medicines:
                # Check if medicine name appears (allowing for partial matches)
                if medicine in text_lower:
                    print(f"✅ Found known medicine: {medicine}")
                    return {
                        'medicine_name': medicine.capitalize(),
                        'original_text': text,
                        'confidence': 'High',
                        'method': 'known_medicine_match'
                    }
            
            # 5. Extract first likely medicine word
            words = text.split()
            medicine_candidates = []
            
            for word in words:
                word_lower = word.lower()
                
                # Skip dosage-related words
                if word_lower in self.dosage_words:
                    continue
                
                # Skip short words and numbers
                if len(word) < 4 or word.isdigit():
                    continue
                
                # Check if word looks like a medicine name
                if re.match(r'^[A-Za-z]{4,}$', word):  # At least 4 letters
                    # Apply corrections if needed
                    corrected_word = self.medicine_corrections.get(word_lower, word)
                    medicine_candidates.append(corrected_word.capitalize())
            
            # 6. Return the best candidate
            if medicine_candidates:
                # Check if any candidate is "Paracetamol" or close
                for candidate in medicine_candidates:
                    candidate_lower = candidate.lower()
                    if any(med in candidate_lower for med in ['paracet', 'acetamin']):
                        print(f"✅ Detected as Paracetamol")
                        return {
                            'medicine_name': 'Paracetamol',
                            'original_text': text,
                            'confidence': 'High',
                            'method': 'pattern_match'
                        }
                    elif any(med in candidate_lower for med in ['ibuprof', 'brufen']):
                        print(f"✅ Detected as Ibuprofen")
                        return {
                            'medicine_name': 'Ibuprofen',
                            'original_text': text,
                            'confidence': 'High',
                            'method': 'pattern_match'
                        }
                    elif any(med in candidate_lower for med in ['amoxicil', 'mox']):
                        print(f"✅ Detected as Amoxicillin")
                        return {
                            'medicine_name': 'Amoxicillin',
                            'original_text': text,
                            'confidence': 'High',
                            'method': 'pattern_match'
                        }
                
                print(f"✅ Using first candidate: {medicine_candidates[0]}")
                return {
                    'medicine_name': medicine_candidates[0],
                    'original_text': text,
                    'confidence': 'Medium',
                    'method': 'word_extraction'
                }
            
            # 7. Fallback logic
            # Extract first significant word
            for word in words:
                if len(word) >= 4 and word[0].isalpha():
                    # Check for common OCR errors
                    word_lower = word.lower()
                    if word_lower.startswith('parac'):
                        print(f"✅ Detected as Paracetamol (fallback)")
                        return {
                            'medicine_name': 'Paracetamol',
                            'original_text': text,
                            'confidence': 'Medium',
                            'method': 'fallback_pattern'
                        }
                    elif word_lower.startswith('ibu'):
                        print(f"✅ Detected as Ibuprofen (fallback)")
                        return {
                            'medicine_name': 'Ibuprofen',
                            'original_text': text,
                            'confidence': 'Medium',
                            'method': 'fallback_pattern'
                        }
                    elif word_lower.startswith('amo'):
                        print(f"✅ Detected as Amoxicillin (fallback)")
                        return {
                            'medicine_name': 'Amoxicillin',
                            'original_text': text,
                            'confidence': 'Medium',
                            'method': 'fallback_pattern'
                        }
                    print(f"⚠️ Using fallback word: {word}")
                    return {
                        'medicine_name': word.capitalize(),
                        'original_text': text,
                        'confidence': 'Low',
                        'method': 'fallback'
                    }
            
            # 8. Ultimate fallback
            print("⚠️ Could not identify medicine")
            return {
                'medicine_name': 'Unknown',
                'original_text': text,
                'confidence': 'Very Low',
                'method': 'unknown'
            }
            
        except Exception as e:
            print(f"❌ Error processing medicine image: {e}")
            import traceback
            traceback.print_exc()
            return {
                'medicine_name': 'Error',
                'original_text': '',
                'confidence': 'Error',
                'method': 'error',
                'error': str(e)
            }

    def extract_from_image(self, image_path: str) -> Dict[str, Any]:
        """
        Extract medicine information from medicine strip/image
        """
        result = self.clean_and_extract_medicine(image_path)
        
        # Extract dosage if present
        dosage = ''
        if result['original_text']:
            # Look for dosage patterns
            dosage_patterns = [
                r'(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml)',
                r'(\d+)\s*(?:mg|mcg|g|ml)',
                r'(\d+(?:\.\d+)?)\s*(?:mg|mcg|g|ml)'
            ]
            
            for pattern in dosage_patterns:
                match = re.search(pattern, result['original_text'])
                if match:
                    dosage = match.group(0)
                    break
        
        # Extract manufacturer if present
        manufacturer = ''
        manufacturer_patterns = [
            r'(?i)(cipla|sun|ranbaxy|glaxo|pfizer|novartis|roche|zydus|mankind|alembic)',
            r'(?i)(ltd|limited|pharma|pharmaceuticals)',
        ]
        
        for pattern in manufacturer_patterns:
            match = re.search(pattern, result['original_text'])
            if match:
                manufacturer = match.group(1).capitalize()
                break
        
        return {
            'medicine_name': result['medicine_name'],
            'dosage': dosage,
            'confidence': result['confidence'],
            'manufacturer': manufacturer,
            'extraction_method': result['method'],
            'original_text_sample': result['original_text'][:100] + '...' if result['original_text'] else '',
            'status': 'success' if result['medicine_name'] not in ['Unknown', 'Error'] else 'failed'
        }