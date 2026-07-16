from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
from collections import defaultdict
from app.db.session import get_db
from app.db.models import Post, Event, Alert, DisasterPrediction

router = APIRouter()

@router.get("/summary")
def get_summary(db: Session = Depends(get_db)):
    total_posts = db.query(Post).count()
    disaster_posts = db.query(Post).join(DisasterPrediction).filter(
        DisasterPrediction.is_disaster == True
    ).count()
    active_events = db.query(Event).filter(Event.status == "Active").count()
    resolved_events = db.query(Event).filter(Event.status == "Resolved").count()
    unacknowledged_alerts = db.query(Alert).filter(Alert.is_acknowledged == False).count()
    
    # Calculate average confidence
    avg_conf_row = db.query(
        DisasterPrediction.fused_confidence
    ).filter(DisasterPrediction.is_disaster == True).all()
    
    avg_confidence = 0.0
    if avg_conf_row:
        avg_confidence = sum([c[0] for c in avg_conf_row]) / len(avg_conf_row)

    return {
        "total_posts": total_posts,
        "disaster_posts": disaster_posts,
        "active_events": active_events,
        "resolved_events": resolved_events,
        "unacknowledged_alerts": unacknowledged_alerts,
        "avg_confidence": float(round(avg_confidence, 2))
    }

@router.get("/trends")
def get_trends(db: Session = Depends(get_db)):
    # Fetch posts from the last 24 hours
    now = datetime.now(timezone.utc)
    one_day_ago = now - timedelta(days=1)
    
    posts = db.query(Post).join(DisasterPrediction).filter(
        Post.created_at >= one_day_ago
    ).all()
    
    # Group by hour
    # We want a dictionary of {hour_string: {"crisis": int, "normal": int}}
    hourly_data = defaultdict(lambda: {"crisis": 0, "normal": 0})
    
    # Pre-fill last 24 hours to ensure zero counts appear in the timeline
    for i in range(24):
        hour_time = now - timedelta(hours=i)
        hour_str = hour_time.strftime("%H:00")
        hourly_data[hour_str] = {"crisis": 0, "normal": 0}
        
    for post in posts:
        # Match nearest hour
        hour_str = post.created_at.strftime("%H:00")
        if post.prediction.is_disaster:
            hourly_data[hour_str]["crisis"] += 1
        else:
            hourly_data[hour_str]["normal"] += 1
            
    # Sort chronologically (reconstruct list starting 24h ago to now)
    sorted_trends = []
    for i in reversed(range(24)):
        hour_time = now - timedelta(hours=i)
        hour_str = hour_time.strftime("%H:00")
        sorted_trends.append({
            "hour": hour_str,
            "crisis": hourly_data[hour_str]["crisis"],
            "normal": hourly_data[hour_str]["normal"]
        })
        
    return sorted_trends

@router.get("/distributions")
def get_distributions(db: Session = Depends(get_db)):
    # Categories counts
    categories = ["Normal", "Flood", "Fire", "Earthquake", "Hurricane"]
    cat_distribution = []
    for cat in categories:
        count = db.query(Post).join(DisasterPrediction).filter(
            DisasterPrediction.fused_category == cat
        ).count()
        cat_distribution.append({"name": cat, "value": count})
        
    # Severities counts
    severities = ["Low", "Medium", "High", "Critical"]
    sev_distribution = []
    for sev in severities:
        count = db.query(DisasterPrediction).filter(
            DisasterPrediction.severity == sev
        ).count()
        sev_distribution.append({"name": sev, "value": count})
        
    # Active event category count
    event_cats = db.query(Event.category).filter(Event.status == "Active").all()
    event_distribution = defaultdict(int)
    for cat_tuple in event_cats:
        event_distribution[cat_tuple[0]] += 1
        
    event_data = [{"name": cat, "value": count} for cat, count in event_distribution.items()]
    
    return {
        "categories": cat_distribution,
        "severities": sev_distribution,
        "active_events": event_data
    }
