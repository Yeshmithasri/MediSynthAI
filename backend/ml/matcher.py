# backend/ml/matcher.py
import difflib
from typing import Dict, Any

class MedicineMatcher:
    def __init__(self):
        # Medicine synonyms and variations
        self.medicine_variations = {
            'paracetamol': ['acetaminophen', 'panadol', 'calpol', 'dolo', 'crocin', 'para', 'acetamol'],
            'ibuprofen': ['brufen', 'advil', 'nurofen', 'ibu', 'profen'],
            'amoxicillin': ['amox', 'mox', 'amoxycillin', 'amoxicil', 'amoxi'],
            'digoxin': ['lanoxin', 'digitalis'],
            'azithromycin': ['azithro', 'zithromax', 'azee', 'azith'],
            'aspirin': ['asa', 'acetylsalicylic'],
            'metformin': ['glucophage', 'metform', 'formin'],
            'omeprazole': ['omez', 'prilosec', 'omep', 'prazole'],
        }

    def normalize_name(self, name: str) -> str:
        """Normalize medicine name for comparison"""
        if not name:
            return ""
        
        # Convert to lowercase
        name_lower = name.lower()
        
        # Remove extra text
        name_clean = name_lower
        for word in ['tablet', 'tab', 'mg', 'g', 'ml', 'capsule', 'cap', '-', '(', ')', '[', ']', '+', '/']:
            name_clean = name_clean.replace(word, '')
        
        # Remove extra spaces
        name_clean = ' '.join(name_clean.split())
        
        return name_clean

    def find_variation_match(self, name1: str, name2: str) -> bool:
        """Check if names match through known variations"""
        name1_norm = self.normalize_name(name1)
        name2_norm = self.normalize_name(name2)
        
        # Check direct match
        if name1_norm == name2_norm:
            return True
        
        # Check if one contains the other
        if name1_norm in name2_norm or name2_norm in name1_norm:
            return True
        
        # Check known variations
        for base_name, variations in self.medicine_variations.items():
            name1_match = name1_norm == base_name or any(var in name1_norm for var in variations)
            name2_match = name2_norm == base_name or any(var in name2_norm for var in variations)
            
            if name1_match and name2_match:
                return True
        
        return False

    def calculate_similarity(self, name1: str, name2: str) -> float:
        """Calculate similarity score between two names"""
        name1_norm = self.normalize_name(name1)
        name2_norm = self.normalize_name(name2)
        
        # Use sequence matcher
        similarity = difflib.SequenceMatcher(None, name1_norm, name2_norm).ratio()
        
        # Boost similarity if one contains the other
        if name1_norm in name2_norm or name2_norm in name1_norm:
            similarity = min(similarity + 0.2, 1.0)
        
        return similarity

    def compare(self, prescription_medicine: str, image_medicine: str) -> Dict[str, Any]:
        """Compare medicine names and return match details"""
        print(f"🔍 Comparing: '{prescription_medicine}' vs '{image_medicine}'")
        
        # Calculate similarity
        similarity = self.calculate_similarity(prescription_medicine, image_medicine)
        
        # Determine if it's a match
        is_match = similarity > 0.6 or self.find_variation_match(prescription_medicine, image_medicine)
        
        # Determine confidence level
        if similarity >= 0.9:
            confidence = "Very High"
            match_percentage = "95%"
        elif similarity >= 0.8:
            confidence = "High"
            match_percentage = "85%"
        elif similarity >= 0.7:
            confidence = "Medium"
            match_percentage = "75%"
        elif similarity >= 0.6:
            confidence = "Low"
            match_percentage = "65%"
        else:
            confidence = "Very Low"
            match_percentage = f"{int(similarity * 100)}%"
        
        # Additional details
        details = {
            "similarity_score": round(similarity, 3),
            "prescription_normalized": self.normalize_name(prescription_medicine),
            "image_normalized": self.normalize_name(image_medicine),
            "variation_match": self.find_variation_match(prescription_medicine, image_medicine),
            "algorithm": "fuzzy_string_matching"
        }
        
        result = {
            "is_match": is_match,
            "confidence": confidence,
            "match_percentage": match_percentage,
            "details": details
        }
        
        print(f"✅ Comparison result: {is_match} ({confidence}, {match_percentage})")
        return result