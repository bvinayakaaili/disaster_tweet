import os
import sys
import asyncio

# Add project root to python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy.orm import Session
from app.db.session import engine, Base, SessionLocal
from app.db.models import Post, Event, DisasterPrediction
from app.ml.nlp_pipeline import nlp_pipeline
from app.ml.cv_pipeline import cv_pipeline
from app.ml.fusion_engine import fusion_engine
from app.services.clustering import event_clustering_service

def run_pipeline_test():
    print("==================================================")
    print("STARTING PIPELINE TEST: CRISIS INTELLIGENCE ENGINE")
    print("==================================================")

    # 1. Initialize Test DB (sqlite)
    print("\n[Step 1] Initializing SQLite database tables...")
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    print("Database tables initialized successfully.")

    # 2. Test NLP Heuristics
    print("\n[Step 2] Testing NLP classification & location extraction...")
    fire_text = "Thick smoke and massive fire spreading in the hills of Los Angeles! Need immediate help."
    nlp_res = asyncio.run(nlp_pipeline.analyze(fire_text, db=db))
    
    print(f"Text: '{fire_text}'")
    print(f"NLP Prediction: {nlp_res['category']} (Confidence: {nlp_res['confidence']})")
    print(f"Severity: {nlp_res['severity']}")
    print(f"Extracted Locations: {nlp_res['locations']}")
    
    assert nlp_res["category"] == "Fire", "NLP should classify as Fire"
    assert nlp_res["severity"] == "High" or nlp_res["severity"] == "Critical", "Severity should be high"
    assert len(nlp_res["locations"]) > 0, "Should extract Los Angeles"
    assert nlp_res["locations"][0]["name"] == "Los Angeles", "First location should be Los Angeles"
    print("NLP Pipeline validation PASSED.")

    # 3. Test CV Heuristics
    print("\n[Step 3] Testing CV hazard detection...")
    mock_filename = "flood_incident_nyc_01.jpg"
    cv_res = cv_pipeline.analyze_image(mock_filename)
    print(f"Filename: '{mock_filename}'")
    print(f"CV Prediction: {cv_res['category']} (Confidence: {cv_res['confidence']})")
    
    assert cv_res["category"] == "Flood", "CV should classify as Flood from filename"
    print("CV Pipeline validation PASSED.")

    # 4. Test Multi-modal Fusion
    print("\n[Step 4] Testing Multi-modal Fusion logic...")
    # Text says flood, image says flood
    fused_res = fusion_engine.fuse(
        nlp_res={"category": "Flood", "confidence": 0.80, "severity": "High"},
        cv_res={"category": "Flood", "confidence": 0.90}
    )
    print("Agreement Fusion:", fused_res)
    assert fused_res["fused_category"] == "Flood"
    assert fused_res["fused_confidence"] > 0.85, "Confidence should boost on agreement"
    
    # Conflict: Text says Fire, image says Flood
    conflict_res = fusion_engine.fuse(
        nlp_res={"category": "Fire", "confidence": 0.85, "severity": "High"},
        cv_res={"category": "Flood", "confidence": 0.70}
    )
    print("Conflict Fusion:", conflict_res)
    # Fire confidence is 0.85, flood is 0.70. Should select Fire.
    assert conflict_res["fused_category"] == "Fire", "Conflict resolver should select higher confidence"
    print("Fusion Engine validation PASSED.")

    # 5. Test DBSCAN Event Clustering
    print("\n[Step 5] Testing Event Clustering...")
    # We will insert three similar posts in New York and see if they cluster
    post1_text = "Flooding in Manhattan New York! Streets underwater."
    post2_text = "Severe floods in NYC Manhattan! Huge traffic delays."
    post3_text = "Water is rising in New York! Flash flood alert."
    
    post_texts = [post1_text, post2_text, post3_text]
    posts = []
    
    for idx, text in enumerate(post_texts):
        # Insert post
        p = Post(
            text=text,
            username=f"reporter_{idx}",
            source="Test",
            latitude=40.7128 + (idx * 0.01), # close coordinates
            longitude=-74.0060 - (idx * 0.01)
        )
        db.add(p)
        db.commit()
        db.refresh(p)
        posts.append(p)
        
        # Analyze and fuse
        nlp_out = asyncio.run(nlp_pipeline.analyze(text, db=db))
        fused_out = fusion_engine.fuse(nlp_out)
        
        pred = DisasterPrediction(
            post_id=p.id,
            nlp_category=fused_out["nlp_category"],
            nlp_confidence=fused_out["nlp_confidence"],
            fused_category=fused_out["fused_category"],
            fused_confidence=fused_out["fused_confidence"],
            severity=fused_out["severity"],
            is_disaster=fused_out["is_disaster"]
        )
        db.add(pred)
        db.commit()
        db.refresh(p)
        
        # Cluster
        event = event_clustering_service.process_post(db, p)
        if event:
            print(f"Post {idx+1} clustered into Event: ID {event.id} - '{event.name}' (Centroid: {event.latitude}, {event.longitude})")
            
    # Check if they grouped
    # The first post will not cluster immediately (needs min_samples=2)
    # The second post will trigger cluster creation and group post1 and post2.
    # The third post will join the existing event.
    db.refresh(posts[0])
    db.refresh(posts[1])
    db.refresh(posts[2])
    
    assert posts[0].event_id is not None, "Post 1 should be linked to an event after clustering"
    assert posts[1].event_id is not None, "Post 2 should be linked to an event after clustering"
    assert posts[2].event_id is not None, "Post 3 should be linked to an event after clustering"
    assert posts[0].event_id == posts[1].event_id == posts[2].event_id, "All posts should belong to the same Event"
    
    event_id = posts[0].event_id
    ev = db.query(Event).filter(Event.id == event_id).first()
    print(f"Final clustered event details: Status={ev.status}, Category={ev.category}, Severity={ev.severity}")
    
    db.close()

    # 6. Test Confidence Threshold
    print("\n[Step 6] Testing low confidence threshold for out-of-domain post...")
    db = SessionLocal()
    # This bank fraud post should have low zero-shot confidence for Earthquake/Flood/etc.
    # Therefore, it should default to 'Normal'.
    bank_text = "Bank Employee Falsely Obtains $240,000 in US Government Loans, Splurges on Personal and Other Unauthorized Expenses: Federal Reserve A former bank insider is now banned from working in the banking industry."
    bank_res = asyncio.run(nlp_pipeline.analyze(bank_text, db=db))
    print(f"Bank Fraud Text Prediction: {bank_res['category']} (Confidence: {bank_res['confidence']})")
    assert bank_res["category"] == "Normal", "Out-of-domain low-confidence post should default to Normal"
    print("Confidence threshold validation PASSED.")
    db.close()

    # 7. Test Location Guard in Clustering
    print("\n[Step 7] Testing location guard in event clustering...")
    db = SessionLocal()
    # Insert a localized Earthquake event (e.g. in Tokyo)
    tokyo_event = Event(
        name="Earthquake Outbreak near Tokyo",
        category="Earthquake",
        severity="High",
        status="Active",
        latitude=35.6762,
        longitude=139.6503
    )
    db.add(tokyo_event)
    db.commit()
    db.refresh(tokyo_event)

    # Now create an Earthquake post with location: None (no lat/lng)
    none_loc_post = Post(
        text="Feeling shaking in a random place! Earthquake tremor detected.",
        username="anonymous",
        source="Test",
        latitude=None,
        longitude=None
    )
    db.add(none_loc_post)
    db.commit()
    db.refresh(none_loc_post)

    # Run analysis & fusion
    eq_nlp = asyncio.run(nlp_pipeline.analyze(none_loc_post.text, db=db))
    eq_fused = fusion_engine.fuse(eq_nlp)
    pred_eq = DisasterPrediction(
        post_id=none_loc_post.id,
        nlp_category=eq_fused["nlp_category"],
        nlp_confidence=eq_fused["nlp_confidence"],
        fused_category=eq_fused["fused_category"],
        fused_confidence=eq_fused["fused_confidence"],
        severity=eq_fused["severity"],
        is_disaster=eq_fused["is_disaster"]
    )
    db.add(pred_eq)
    db.commit()
    db.refresh(none_loc_post)

    # Attempt to cluster the post
    clustered_event = event_clustering_service.process_post(db, none_loc_post)
    
    # It should NOT match to the Tokyo event because of location guard (one has coordinates, the other doesn't)
    assert clustered_event is None or clustered_event.id != tokyo_event.id, "Location-less post should NOT match Tokyo event"
    print("Location guard clustering validation PASSED.")
    db.close()

    print("\n==================================================")
    print("ALL TESTS PASSED SUCCESSFULLY! BACKEND PIPELINE OK")
    print("==================================================")

if __name__ == "__main__":
    run_pipeline_test()
