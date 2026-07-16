import numpy as np
from sqlalchemy.orm import Session
from sklearn.cluster import DBSCAN
from typing import Optional, List
from app.db.models import Post, Event, DisasterPrediction
from app.ml.nlp_pipeline import nlp_pipeline
from app.core.config import settings

class EventClusteringService:
    def process_post(self, db: Session, post: Post) -> Optional[Event]:
        """
        Takes a new post, runs clustering, assigns it to an Event (existing or new),
        and updates the post and event details.
        """
        # Ensure we have a disaster prediction
        pred = post.prediction
        if not pred or not pred.is_disaster:
            return None

        category = pred.fused_category
        post_emb = nlp_pipeline.get_embeddings(post.text)
        
        # 1. Look for existing active events of the same category
        active_events = db.query(Event).filter(
            Event.category == category,
            Event.status == "Active"
        ).all()
        
        best_event = None
        best_score = -1.0
        
        for event in active_events:
            # Calculate distance based on geo coordinates if available.
            # If both have coordinates, we check distance.
            # If one has coordinates but the other does not, they cannot match spatially.
            # If neither has coordinates, we allow them to match spatially (semantic fallback).
            spatial_match = True
            if post.latitude is not None and post.longitude is not None and event.latitude is not None and event.longitude is not None:
                dist = np.sqrt((post.latitude - event.latitude)**2 + (post.longitude - event.longitude)**2)
                # If further than 3 degrees (approx 300km), we don't cluster them geospatially
                if dist > 3.0:
                    spatial_match = False
            elif (post.latitude is not None or post.longitude is not None) or (event.latitude is not None or event.longitude is not None):
                spatial_match = False
                
            if not spatial_match:
                continue

            # Calculate semantic similarity
            event_posts = db.query(Post).filter(Post.event_id == event.id).all()
            if not event_posts:
                continue
                
            embeddings = []
            for ep in event_posts:
                emb = nlp_pipeline.get_embeddings(ep.text)
                embeddings.append(emb)
            
            # Centroid embedding
            centroid = np.mean(embeddings, axis=0)
            centroid = centroid / np.linalg.norm(centroid)  # Re-normalize
            
            # Cosine similarity (dot product since they are L2 normalized)
            similarity = float(np.dot(post_emb, centroid))
            
            if similarity > 0.65 and similarity > best_score:
                best_score = similarity
                best_event = event

        # 2. If matched an existing active event, assign and update centroid
        if best_event:
            post.event_id = best_event.id
            db.commit()
            self._update_event_centroid(db, best_event)
            return best_event

        # 3. If no matching event, find other unassigned posts of same category
        unassigned_posts = db.query(Post).join(DisasterPrediction).filter(
            Post.event_id.is_(None),
            DisasterPrediction.fused_category == category,
            Post.id != post.id
        ).limit(50).all()
        
        candidates = unassigned_posts + [post]
        if len(candidates) < settings.DBSCAN_MIN_SAMPLES:
            # Not enough posts to cluster yet, leave unassigned
            return None

        # Build embedding matrix
        emb_matrix = np.array([nlp_pipeline.get_embeddings(c.text) for c in candidates])
        
        # Run DBSCAN (using cosine distance: 1 - cosine_similarity)
        # Cosine distance is bounded between 0 and 2.
        # We can construct distance matrix or let sklearn handle it.
        # To avoid scipy complex metric calculations, we do manual cosine distance:
        # Since vectors are normalized, dist(x, y) = 1 - dot(x, y)
        dot_product = np.dot(emb_matrix, emb_matrix.T)
        dist_matrix = np.clip(1.0 - dot_product, 0.0, 2.0)
        
        dbscan = DBSCAN(eps=settings.DBSCAN_EPS, min_samples=settings.DBSCAN_MIN_SAMPLES, metric="precomputed")
        labels = dbscan.fit_predict(dist_matrix)
        
        # Check label of the new post (last item)
        new_post_label = labels[-1]
        
        if new_post_label != -1:
            # We found a cluster! Gather all posts in this cluster
            cluster_posts = [candidates[i] for i, lbl in enumerate(labels) if lbl == new_post_label]
            
            # Determine location name for event
            loc_names = [p.location_name for p in cluster_posts if p.location_name]
            event_location = loc_names[0] if loc_names else "Unspecified Region"
            
            # Determine highest severity in cluster
            severities = [p.prediction.severity for p in cluster_posts if p.prediction]
            severity_order = {"Low": 1, "Medium": 2, "High": 3, "Critical": 4}
            max_severity = "Low"
            for sev in severities:
                if severity_order.get(sev, 1) > severity_order.get(max_severity, 1):
                    max_severity = sev
            
            # Create new event
            new_event = Event(
                name=f"{category} Outbreak near {event_location}",
                category=category,
                severity=max_severity,
                status="Active"
            )
            db.add(new_event)
            db.commit()
            db.refresh(new_event)
            
            # Assign all posts in cluster to the new event
            for cp in cluster_posts:
                cp.event_id = new_event.id
            db.commit()
            
            # Update centroid coordinates
            self._update_event_centroid(db, new_event)
            return new_event

        return None

    def _update_event_centroid(self, db: Session, event: Event):
        # Query posts and compute averages
        posts = db.query(Post).filter(Post.event_id == event.id).all()
        lats = [p.latitude for p in posts if p.latitude is not None]
        lngs = [p.longitude for p in posts if p.longitude is not None]
        
        if lats and lngs:
            event.latitude = float(np.mean(lats))
            event.longitude = float(np.mean(lngs))
            
        # Update event severity to highest of member posts
        severities = [p.prediction.severity for p in posts if p.prediction]
        severity_order = {"Low": 1, "Medium": 2, "High": 3, "Critical": 4}
        max_severity = "Low"
        for sev in severities:
            if severity_order.get(sev, 1) > severity_order.get(max_severity, 1):
                max_severity = sev
        event.severity = max_severity
        
        db.commit()

event_clustering_service = EventClusteringService()
