import asyncio
import random
import logging
from typing import Optional, List
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.db.session import SessionLocal
from app.db.models import Post, Image, DisasterPrediction, Alert, Location, Event
from app.ml.nlp_pipeline import nlp_pipeline
from app.ml.cv_pipeline import cv_pipeline
from app.ml.fusion_engine import fusion_engine
from app.services.clustering import event_clustering_service
from app.services.websocket_manager import websocket_manager
from app.core.config import settings

logger = logging.getLogger("simulator")

SIMULATED_TEMPLATES = [
    # Floods
    ("Water levels are rising fast in Manhattan! Streets are completely flooded and cars are submerged.", "NYC", 40.7128, -74.0060, "flood_manhattan.jpg"),
    ("Major flash flood warning in Brooklyn. Avoid driving, basement apartments are filling up with water!", "Brooklyn", 40.6782, -73.9442, "flood_brooklyn.jpg"),
    ("Miami streets look like rivers after the heavy storm surge. Severe coastal flooding ongoing.", "Miami", 25.7617, -80.1918, "flood_miami.jpg"),
    ("The local river broke its banks here in Houston. Residential areas are inundated with water.", "Houston", 29.7604, -95.3698, "flood_houston.jpg"),
    
    # Fires
    ("Huge forest fire spreading rapidly in the hills of Los Angeles. Evacuation orders are being issued!", "Los Angeles", 34.0522, -118.2437, "fire_la_hills.jpg"),
    ("Thick black smoke billing from a warehouse fire in downtown San Francisco. 3 alarms active.", "SF", 37.7749, -122.4194, "fire_sf_warehouse.jpg"),
    ("Wildfire alerts activated across Southern California. Firefighters are battling high winds and dry brush.", "LA", 34.0522, -118.2437, "fire_brush.jpg"),
    
    # Earthquakes
    ("Felt a massive earthquake shaking Tokyo! Buildings swayed for almost a minute. Hope everyone is safe.", "Tokyo", 35.6762, 139.6503, "earthquake_tokyo.jpg"),
    ("A strong magnitude 6.2 tremor just shook Seattle. Shelves emptied and structural cracks reported.", "Seattle", 47.6062, -122.3321, "earthquake_seattle.jpg"),
    ("Reports of collapsed buildings and trapped residents in San Francisco following the severe quake.", "SF", 37.7749, -122.4194, "earthquake_sf_rubble.jpg"),
    
    # Hurricanes
    ("Tornado touchdown confirmed in the suburbs of Houston Texas! Houses damaged, seeking shelter now.", "Texas", 31.9686, -99.9018, "hurricane_texas.jpg"),
    ("Severe hurricane storm winds tearing down power lines and trees here in Florida. Absolute chaos.", "Florida", 27.6648, -81.5158, "hurricane_florida.jpg"),
    ("Category 3 storm making landfall near Miami. Winds peaking at 120mph, shutters are rattling.", "Miami", 25.7617, -80.1918, "hurricane_miami.jpg"),
    
    # Normal (Non-crisis)
    ("Loving the sunny weather in New York today! Perfect afternoon for a walk in Central Park.", "NYC", 40.7128, -74.0060, None),
    ("Had some amazing tacos in Los Angeles. Highly recommend the food trucks around here.", "LA", 34.0522, -118.2437, None),
    ("Commute on the London Underground was surprisingly quiet this morning. Heading to work.", "London", 51.5074, -0.1278, None),
    ("Spent the afternoon visiting shrines in Tokyo. So peaceful and beautiful.", "Tokyo", 35.6762, 139.6503, None),
    ("San Francisco fog is rolling in over the Golden Gate Bridge. Stunning view.", "SF", 37.7749, -122.4194, None),
    ("Busy morning in Boston, drinking coffee and preparing for the big meeting.", "Boston", 42.3601, -71.0589, None)
]

USERNAMES = ["citizen_reporter", "weather_tracker", "crisis_mapper", "daily_news_feed", "local_watcher", "john_d", "sarah_m", "safety_first"]

class IngestionSimulator:
    def __init__(self):
        self.is_running = False
        self.task = None
        self.last_post_time = None
        self.posts_generated = 0

    def start(self):
        if not self.is_running:
            self.is_running = True
            self.task = asyncio.create_task(self.run_loop())
            print("[Simulator] Started real-time simulated feed ingestion loop.")

    def stop(self):
        if self.is_running:
            self.is_running = False
            if self.task:
                self.task.cancel()
            print("[Simulator] Stopped simulated feed ingestion.")

    async def run_loop(self):
        try:
            # Wait on startup
            await asyncio.sleep(2)
            while self.is_running:
                db = SessionLocal()
                try:
                    # Pick a random template
                    template = random.choice(SIMULATED_TEMPLATES)
                    text, loc_name, lat_base, lng_base, img_file = template
                    
                    # Add tiny jitter to coordinates so posts are not exactly stacked
                    lat = lat_base + random.uniform(-0.08, 0.08)
                    lng = lng_base + random.uniform(-0.08, 0.08)
                    
                    username = f"{random.choice(USERNAMES)}_{random.randint(10, 99)}"
                    
                    # Process the post
                    await self.ingest_and_process_post(
                        db=db,
                        text=text,
                        username=username,
                        source="Simulated",
                        image_filename=img_file,
                        latitude=lat,
                        longitude=lng,
                        location_name=loc_name
                    )
                    self.last_post_time = datetime.now(timezone.utc)
                    self.posts_generated += 1
                except Exception as e:
                    logger.error(f"[Simulator] Error processing post: {e}", exc_info=True)
                finally:
                    db.close()
                
                await asyncio.sleep(settings.SIMULATION_INTERVAL)
        except asyncio.CancelledError:
            pass

    async def ingest_and_process_post(
        self,
        db: Session,
        text: str,
        username: str,
        source: str = "Simulated",
        image_filename: Optional[str] = None,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
        location_name: Optional[str] = None
    ) -> Post:
        """
        Processes a new post: saves to DB, triggers NLP, CV, Fusion, Clustering, and Alerts,
        and broadcasts everything to the active WebSocket dashboard clients.
        """
        # 1. Create and save post
        post = Post(
            text=text,
            source=source,
            username=username,
            location_name=location_name,
            latitude=latitude,
            longitude=longitude,
            created_at=datetime.now(timezone.utc)
        )
        db.add(post)
        db.commit()
        db.refresh(post)

        # 2. Run NLP analysis
        nlp_res = await nlp_pipeline.analyze(text, db=db)
        
        # Save extracted locations if any
        for loc in nlp_res["locations"]:
            # If post had no coordinates, set them based on first extracted location
            if post.latitude is None:
                post.latitude = loc["lat"]
                post.longitude = loc["lng"]
                post.location_name = loc["name"]
            
            db_loc = Location(
                post_id=post.id,
                entity_name=loc["name"],
                latitude=loc["lat"],
                longitude=loc["lng"]
            )
            db.add(db_loc)
        db.commit()

        # 3. Process image if provided
        cv_res = None
        if image_filename:
            # We construct a mock path. In a real system, this would be an uploaded file path.
            # Using static assets path
            file_path = f"/static/uploads/{image_filename}"
            cv_res = cv_pipeline.analyze_image(f"static/uploads/{image_filename}")
            
            img_model = Image(
                post_id=post.id,
                file_path=file_path,
                predicted_class=cv_res["category"],
                confidence=cv_res["confidence"]
            )
            db.add(img_model)
            db.commit()

        # 4. Run Multi-modal Fusion
        fused = fusion_engine.fuse(nlp_res, cv_res)
        
        # Save Prediction
        prediction = DisasterPrediction(
            post_id=post.id,
            nlp_category=fused["nlp_category"],
            nlp_confidence=fused["nlp_confidence"],
            cv_category=fused["cv_category"],
            cv_confidence=fused["cv_confidence"],
            fused_category=fused["fused_category"],
            fused_confidence=fused["fused_confidence"],
            severity=fused["severity"],
            is_disaster=fused["is_disaster"]
        )
        db.add(prediction)
        db.commit()
        db.refresh(post)

        # 5. Run Event Clustering
        event = None
        if fused["is_disaster"]:
            event = event_clustering_service.process_post(db, post)
            db.refresh(post)

        # 6. Check for high-severity Alerts
        alert = None
        if (
            fused["is_disaster"] and 
            fused["fused_confidence"] >= settings.ALERT_CONFIDENCE_THRESHOLD and
            fused["severity"] in ["High", "Critical"]
        ):
            alert_message = f"CRITICAL: {fused['fused_category']} threat detected at {post.location_name or 'unspecified location'}. Details: {text[:60]}..."
            alert = Alert(
                event_id=event.id if event else None,
                post_id=post.id,
                message=alert_message,
                severity=fused["severity"],
                is_acknowledged=False
            )
            db.add(alert)
            db.commit()
            db.refresh(alert)

        # 7. Package and Broadcast via WebSocket
        # Prepare post response payload
        images_payload = []
        if image_filename:
            images_payload = [{
                "file_path": f"/static/uploads/{image_filename}",
                "predicted_class": cv_res["category"],
                "confidence": cv_res["confidence"]
            }]
            
        post_data = {
            "id": post.id,
            "text": post.text,
            "source": post.source,
            "username": post.username,
            "location_name": post.location_name,
            "latitude": post.latitude,
            "longitude": post.longitude,
            "created_at": post.created_at.isoformat(),
            "event_id": post.event_id,
            "images": images_payload,
            "prediction": {
                "nlp_category": fused["nlp_category"],
                "nlp_confidence": fused["nlp_confidence"],
                "cv_category": fused["cv_category"],
                "cv_confidence": fused["cv_confidence"],
                "fused_category": fused["fused_category"],
                "fused_confidence": fused["fused_confidence"],
                "severity": fused["severity"],
                "is_disaster": fused["is_disaster"]
            }
        }
        
        broadcast_payload = {
            "type": "NEW_POST",
            "data": post_data
        }
        
        if event:
            broadcast_payload["event"] = {
                "id": event.id,
                "name": event.name,
                "category": event.category,
                "severity": event.severity,
                "status": event.status,
                "latitude": event.latitude,
                "longitude": event.longitude,
                "created_at": event.created_at.isoformat(),
                "updated_at": event.updated_at.isoformat()
            }
            
        if alert:
            broadcast_payload["alert"] = {
                "id": alert.id,
                "event_id": alert.event_id,
                "post_id": alert.post_id,
                "message": alert.message,
                "severity": alert.severity,
                "is_acknowledged": alert.is_acknowledged,
                "created_at": alert.created_at.isoformat()
            }

        # Calculate updated metrics to push to dashboard
        metrics = self._calculate_realtime_metrics(db)
        broadcast_payload["metrics"] = metrics

        await websocket_manager.broadcast(broadcast_payload)
        return post

    def _calculate_realtime_metrics(self, db: Session) -> dict:
        total_posts = db.query(Post).count()
        disaster_posts = db.query(Post).join(DisasterPrediction).filter(DisasterPrediction.is_disaster == True).count()
        active_events = db.query(Event).filter(Event.status == "Active").count()
        unacknowledged_alerts = db.query(Alert).filter(Alert.is_acknowledged == False).count()
        
        # Breakdown of categories
        categories = ["Flood", "Fire", "Earthquake", "Hurricane"]
        cat_counts = {}
        for cat in categories:
            count = db.query(Post).join(DisasterPrediction).filter(
                DisasterPrediction.fused_category == cat
            ).count()
            cat_counts[cat] = count
            
        return {
            "total_posts": total_posts,
            "disaster_posts": disaster_posts,
            "active_events": active_events,
            "unacknowledged_alerts": unacknowledged_alerts,
            "category_distribution": cat_counts
        }

simulator = IngestionSimulator()
