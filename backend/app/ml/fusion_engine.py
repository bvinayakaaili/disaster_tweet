from typing import Dict, Any, Optional

class FusionEngine:
    def fuse(
        self, 
        nlp_res: Dict[str, Any], 
        cv_res: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Fuses NLP and CV classification scores into a single prediction output.
        nlp_res: {'category': str, 'confidence': float, 'severity': str}
        cv_res: {'category': str, 'confidence': float} (optional)
        """
        nlp_cat = nlp_res["category"]
        nlp_conf = nlp_res["confidence"]
        
        # If no image analysis was done, rely 100% on text/NLP
        if not cv_res:
            is_disaster = nlp_cat != "Normal"
            return {
                "nlp_category": nlp_cat,
                "nlp_confidence": nlp_conf,
                "cv_category": None,
                "cv_confidence": None,
                "fused_category": nlp_cat,
                "fused_confidence": nlp_conf,
                "severity": nlp_res["severity"],
                "is_disaster": is_disaster
            }
            
        cv_cat = cv_res["category"]
        cv_conf = cv_res["confidence"]
        
        # Fusion logic
        fused_category = "Normal"
        fused_confidence = 0.0
        
        strong_normal_signal = bool(nlp_res.get("strong_normal_signal", False))

        # Scenario 0: If text strongly signals a normal or controlled incident, trust NLP over image false positives.
        if strong_normal_signal and nlp_cat == "Normal" and cv_cat != "Normal":
            fused_category = "Normal"
            fused_confidence = max(nlp_conf, 0.85)
        
        # Scenario 1: Both agree
        if fused_confidence == 0.0 and nlp_cat == cv_cat:
            fused_category = nlp_cat
            fused_confidence = min(0.6 * nlp_conf + 0.4 * cv_conf + 0.05, 0.99)
            
        # Scenario 2: One says normal, the other says disaster
        elif fused_confidence == 0.0 and nlp_cat == "Normal" and cv_cat != "Normal":
            if cv_conf > 0.88:
                fused_category = cv_cat
                fused_confidence = max(cv_conf * 0.75, 0.60)
            else:
                fused_category = "Normal"
                fused_confidence = 0.80
            
        elif fused_confidence == 0.0 and nlp_cat != "Normal" and cv_cat == "Normal":
            fused_category = nlp_cat
            fused_confidence = max(nlp_conf * 0.85, 0.60)
            
        # Scenario 3: Both say different disasters (e.g. Flood vs Fire)
        elif fused_confidence == 0.0:
            if nlp_conf >= cv_conf:
                fused_category = nlp_cat
                fused_confidence = nlp_conf * 0.85
            else:
                fused_category = cv_cat
                fused_confidence = cv_conf * 0.85

        is_disaster = fused_category != "Normal"
        
        # Determine Severity based on fused scores and text severity
        text_severity = nlp_res["severity"]
        if not is_disaster:
            fused_severity = "Low"
        else:
            # If confidence is extremely high and text severity is High, boost to Critical
            if fused_confidence > 0.85 and text_severity == "High":
                fused_severity = "Critical"
            elif text_severity == "Critical":
                fused_severity = "Critical"
            elif fused_confidence > 0.70:
                fused_severity = "High"
            elif fused_confidence > 0.50:
                fused_severity = "Medium"
            else:
                fused_severity = "Low"

        return {
            "nlp_category": nlp_cat,
            "nlp_confidence": nlp_conf,
            "cv_category": cv_cat,
            "cv_confidence": cv_conf,
            "fused_category": fused_category,
            "fused_confidence": float(fused_confidence),
            "severity": fused_severity,
            "is_disaster": is_disaster
        }

fusion_engine = FusionEngine()
