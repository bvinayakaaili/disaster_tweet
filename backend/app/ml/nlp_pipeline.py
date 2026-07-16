import re
import numpy as np
import asyncio
from typing import Dict, Any, List, Tuple, Optional
from sqlalchemy.orm import Session
from app.core.config import settings

# Attempt to load heavy packages, but don't fail if they aren't available
HAS_TRANSFORMERS = False
try:
    if not settings.MOCK_AI_MODELS:
        from transformers import pipeline
        import torch
        HAS_TRANSFORMERS = True
except ImportError:
    pass

# Standard cities and coordinates for geo extraction
GEOCENTER_MAP = {
    "new york": (40.7128, -74.0060),
    "nyc": (40.7128, -74.0060),
    "manhattan": (40.7831, -73.9712),
    "brooklyn": (40.6782, -73.9442),
    "los angeles": (34.0522, -118.2437),
    "la": (34.0522, -118.2437),
    "san francisco": (37.7749, -122.4194),
    "sf": (37.7749, -122.4194),
    "miami": (25.7617, -80.1918),
    "florida": (27.6648, -81.5158),
    "houston": (29.7604, -95.3698),
    "texas": (31.9686, -99.9018),
    "chicago": (41.8781, -87.6298),
    "seattle": (47.6062, -122.3321),
    "boston": (42.3601, -71.0589),
    "london": (51.5074, -0.1278),
    "tokyo": (35.6762, 139.6503),
}

CRISIS_KEYWORDS = {
    "Flood": ["flood", "flooded", "floods", "flooding", "water", "drown", "submerged", "river overflow", "heavy rain", "inundated", "inundation", "deluge", "storm surge", "surge"],
    "Fire": ["fire", "smoke", "blaze", "wildfire", "burning", "forest fire", "flames", "firefighter", "inferno", "burnt", "burned", "spark"],
    "Earthquake": ["earthquake", "quake", "tremor", "tremors", "shaking", "shook", "seismic", "aftershock", "ground shook", "richter"],
    "Hurricane": ["hurricane", "tornado", "cyclone", "typhoon", "wind storm", "gale", "severe storm", "landfall", "storm surge", "high winds", "windy"],
}

CRISIS_PHRASE_WEIGHTS = {
    "storm surge": ("Hurricane", 2.0),
    "severe storm": ("Hurricane", 1.5),
    "high winds": ("Hurricane", 1.5),
    "landfall": ("Hurricane", 1.5),
    "hurricane warning": ("Hurricane", 2.0),
    "wildfire": ("Fire", 1.5),
    "controlled fire": ("Normal", 1.0),
    "controlled smoke": ("Normal", 1.0),
}

CATEGORY_PRIORITY = ["Earthquake", "Hurricane", "Fire", "Flood", "Normal"]

class NLPPipeline:
    def __init__(self):
        self.classifier = None
        self.ner_pipeline = None
        self.mock_mode = settings.MOCK_AI_MODELS or not HAS_TRANSFORMERS
        
        if not self.mock_mode:
            try:
                # Load a lightweight zero-shot classification or crisis model
                self.classifier = pipeline(
                    "zero-shot-classification", 
                    model="typeform/distilbert-base-uncased-mnli",
                    device=-1 # CPU by default for portability
                )
                print("[AI NLP] Loaded HuggingFace zero-shot classifier.")
            except Exception as e:
                print(f"[AI NLP] Failed to load HF model: {e}. Falling back to Rule-based NLP.")
                self.mock_mode = True
            
            try:
                # Load a lightweight NER pipeline
                self.ner_pipeline = pipeline(
                    "ner",
                    model="dslim/distilbert-NER",
                    device=-1, # CPU
                    aggregation_strategy="simple"
                )
                print("[AI NLP] Loaded HuggingFace NER pipeline.")
            except Exception as e:
                print(f"[AI NLP] Failed to load NER pipeline: {e}")

    def clean_text(self, text: str) -> str:
        # Lowercase and clean URLs/special characters
        text = text.lower()
        text = re.sub(r"http\S+|www\S+|https\S+", "", text, flags=re.MULTILINE)
        text = re.sub(r"\@\w+|\#\w+", "", text)
        return text.strip()

    def detect_language(self, text: str) -> str:
        # Simple heuristic: if we contain non-ascii, flag as potentially foreign
        # For simplicity, we default to English 'en'
        return "en"

    async def extract_locations(self, text: str, db: Optional[Session] = None) -> List[Tuple[str, float, float]]:
        found_names = []
        
        # 1. Try to extract entities using Transformers NER if available
        if not self.mock_mode and self.ner_pipeline is not None:
            try:
                entities = self.ner_pipeline(text)
                for ent in entities:
                    if ent.get("entity_group") == "LOC" or ent.get("entity") == "LOC":
                        name = ent.get("word")
                        if name and len(name) > 1 and name not in found_names:
                            found_names.append(name)
            except Exception as e:
                print(f"Transformers NER extraction error: {e}")

        # 2. Fall back to GEOCENTER_MAP regex check if NER found nothing or is unavailable
        if not found_names:
            cleaned = text.lower()
            for city in GEOCENTER_MAP.keys():
                pattern = r'\b' + re.escape(city) + r'\b'
                if re.search(pattern, cleaned):
                    found_names.append(city.title())

        # 3. For each location name, geocode it
        locations = []
        import httpx
        for name in found_names:
            lat, lng = None, None
            name_lower = name.lower()
            
            # A. Check GEOCENTER_MAP first (offline check)
            if name_lower in GEOCENTER_MAP:
                lat, lng = GEOCENTER_MAP[name_lower]
            
            # B. Check db cache
            if (lat is None or lng is None) and db is not None:
                try:
                    from app.db.models import Location as DBLocation
                    existing = db.query(DBLocation).filter(DBLocation.entity_name.ilike(name)).first()
                    if existing and existing.latitude is not None:
                        lat, lng = existing.latitude, existing.longitude
                except Exception as e:
                    print(f"Database location cache lookup error: {e}")
            
            # C. Call Nominatim geocoder API
            if lat is None or lng is None:
                url = "https://nominatim.openstreetmap.org/search"
                headers = {"User-Agent": "CrisisIntelligenceEngine/1.0 (admin@crisisintel.org)"}
                params = {"q": name, "format": "json", "limit": 1}
                try:
                    # Rate limiting: wait 1 second before calling external API
                    await asyncio.sleep(1)
                    async with httpx.AsyncClient(timeout=8.0) as client:
                        resp = await client.get(url, headers=headers, params=params)
                        if resp.status_code == 200:
                            res_data = resp.json()
                            if res_data:
                                lat = float(res_data[0]["lat"])
                                lng = float(res_data[0]["lon"])
                except Exception as e:
                    print(f"Nominatim geocoding error for '{name}': {e}")

            if lat is not None and lng is not None:
                locations.append((name, lat, lng))
        
        return locations

    def get_embeddings(self, text: str) -> np.ndarray:
        """
        Generate text embeddings.
        If mock, we create a 128D semantic vector biased by the detected crisis category
        plus some random noise so that DBSCAN clusters them neatly.
        """
        category, _ = self._rule_based_classify(text)
        
        # Base seed based on category to ensure similar categories group together
        seed_map = {
            "Normal": 0.0,
            "Flood": 1.0,
            "Fire": 2.0,
            "Earthquake": 3.0,
            "Hurricane": 4.0
        }
        category_val = seed_map.get(category, 0.0)
        
        # Initialize a deterministic random state for the specific text
        # so same text always gets the same mock embedding
        hash_val = sum(ord(c) for c in text) % 1000
        rng = np.random.default_rng(hash_val)
        
        # 128-dimensional embedding
        embedding = rng.normal(loc=0.0, scale=0.1, size=128)
        # Shift dimensions based on category to create distinct clusters
        offset_idx = int(category_val) * 20
        embedding[offset_idx:offset_idx+20] += 0.8
        
        # L2 Normalize the vector
        norm = np.linalg.norm(embedding)
        if norm > 0:
            embedding = embedding / norm
            
        return embedding

    def _rule_based_classify(self, text: str) -> Tuple[str, float]:
        cleaned = self.clean_text(text)
        scores = {cat: 0.0 for cat in CRISIS_KEYWORDS.keys()}
        
        for category, keywords in CRISIS_KEYWORDS.items():
            for kw in keywords:
                if kw in cleaned:
                    scores[category] += 1.0
        
        for phrase, (category, weight) in CRISIS_PHRASE_WEIGHTS.items():
            if phrase in cleaned:
                if category in scores:
                    scores[category] += weight
                elif category == "Normal":
                    # A phrase that indicates a controlled or negated disaster context
                    scores[category] = scores.get(category, 0.0) + weight
        
        max_cat = "Normal"
        max_score = 0.0
        
        for cat, score in scores.items():
            if score > max_score or (score == max_score and CATEGORY_PRIORITY.index(cat) < CATEGORY_PRIORITY.index(max_cat)):
                max_score = score
                max_cat = cat
                
        if max_score == 0.0:
            return "Normal", 0.90
        
        # Compute confidence based on frequency and weighted phrases
        confidence = min(0.65 + (max_score * 0.08), 0.99)
        return max_cat, confidence

    def _check_negated_disaster(self, text: str) -> Optional[Tuple[str, float]]:
        if re.search(r"\b(no quake|no earthquake|not a quake|not an earthquake|no fire|not a fire|no flood|not a flood|no hurricane|not a hurricane|not recorded|officials said no quake|warning was lifted)\b", text):
            return "Normal", 0.75
        if "controlled" in text and ("fire" in text or "smoke" in text):
            return "Normal", 0.85
        if "no danger" in text and ("fire" in text or "smoke" in text):
            return "Normal", 0.85
        return None

    def _strong_normal_signal(self, text: str) -> bool:
        if re.search(r"\b(controlled|no danger|no threat|not a disaster|not dangerous|declared safe|all clear|warning was lifted)\b", text):
            return True
        return False

    async def analyze(self, text: str, db: Optional[Session] = None) -> Dict[str, Any]:
        cleaned = self.clean_text(text)
        strong_normal_signal = self._strong_normal_signal(cleaned)

        negated = self._check_negated_disaster(cleaned)
        override_normal = False
        if negated is not None:
            category, confidence = negated
            override_normal = category == "Normal"
        elif self.mock_mode:
            category, confidence = self._rule_based_classify(text)
        else:
            try:
                candidate_labels = ["normal", "flood", "fire", "earthquake", "hurricane"]
                res = self.classifier(text, candidate_labels)
                category = res["labels"][0].capitalize()
                confidence = res["scores"][0]

                if strong_normal_signal and category != "Normal" and confidence < 0.90:
                    category = "Normal"
                    confidence = 0.88
                elif category == "Normal" and confidence < 0.80 and not strong_normal_signal:
                    fallback_cat, fallback_conf = self._rule_based_classify(text)
                    if fallback_cat != "Normal" and fallback_conf > 0.70:
                        category = fallback_cat
                        confidence = max(confidence, 0.70)
                elif category != "Normal" and confidence < 0.45:
                    fallback_cat, fallback_conf = self._rule_based_classify(text)
                    if fallback_cat == category and fallback_conf > 0.70:
                        confidence = max(confidence, 0.65)
                    else:
                        category = "Normal"
                        confidence = 1.0 - confidence
            except Exception as e:
                # Catch runtime model errors and fallback
                category, confidence = self._rule_based_classify(text)
        
        # Extract location entities
        locations = await self.extract_locations(text, db=db)
        
        # Sentiment prediction: simple rule-based sentiment
        negative_words = ["damage", "injured", "dead", "destroy", "collapse", "ruin", "scared", "trapped", "help", "panic", "casualty"]
        neg_count = sum(1 for w in negative_words if w in cleaned)
        sentiment = "Negative" if neg_count > 0 or category != "Normal" else "Neutral"
        
        # Severity calculation (Low, Medium, High, Critical)
        if category == "Normal":
            severity = "Low"
        else:
            if neg_count >= 3 or "critical" in cleaned or "emergency" in cleaned or "trapped" in cleaned:
                severity = "Critical"
            elif neg_count >= 1 or "help" in cleaned or "warning" in cleaned:
                severity = "High"
            else:
                severity = "Medium"

        return {
            "category": category,
            "confidence": float(confidence),
            "sentiment": sentiment,
            "severity": severity,
            "locations": [{"name": name, "lat": lat, "lng": lng} for name, lat, lng in locations],
            "language": self.detect_language(text),
            "strong_normal_signal": strong_normal_signal
        }

nlp_pipeline = NLPPipeline()
