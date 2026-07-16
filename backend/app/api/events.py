from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from typing import List, Optional
from app.db.session import get_db
from app.db.models import Event, Post
from app.schemas.events import EventResponse, EventUpdate
from app.schemas.posts import PostResponse
from app.api.auth import RoleChecker
from app.services.websocket_manager import websocket_manager

router = APIRouter()

@router.get("", response_model=List[EventResponse])
def get_events(
    status: Optional[str] = None,
    category: Optional[str] = None,
    severity: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Event)
    
    if status:
        query = query.filter(Event.status == status)
    if category:
        query = query.filter(Event.category == category)
    if severity:
        query = query.filter(Event.severity == severity)
        
    events = query.order_by(desc(Event.updated_at)).all()
    
    # Enrich events with post count
    enriched_events = []
    for event in events:
        post_count = db.query(Post).filter(Post.event_id == event.id).count()
        # Create schema instance
        event_dict = event.__dict__.copy()
        event_dict["post_count"] = post_count
        enriched_events.append(event_dict)
        
    return enriched_events

@router.get("/{event_id}", response_model=EventResponse)
def get_event(event_id: int, db: Session = Depends(get_db)):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
        
    post_count = db.query(Post).filter(Post.event_id == event.id).count()
    event_dict = event.__dict__.copy()
    event_dict["post_count"] = post_count
    return event_dict

@router.get("/{event_id}/posts", response_model=List[PostResponse])
def get_event_posts(event_id: int, db: Session = Depends(get_db)):
    # Check if event exists
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
        
    posts = db.query(Post).filter(Post.event_id == event_id).order_by(desc(Post.created_at)).all()
    return posts

@router.put("/{event_id}", response_model=EventResponse)
async def update_event(
    event_id: int,
    event_in: EventUpdate,
    db: Session = Depends(get_db),
    current_user = Depends(RoleChecker(["Responder", "Admin"]))
):
    """
    Responders or Admins can rename events, resolve them, or adjust their severity.
    """
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
        
    update_data = event_in.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(event, key, value)
        
    db.commit()
    db.refresh(event)
    
    # Broadcast status change via WebSocket
    post_count = db.query(Post).filter(Post.event_id == event.id).count()
    event_payload = {
        "id": event.id,
        "name": event.name,
        "category": event.category,
        "severity": event.severity,
        "status": event.status,
        "latitude": event.latitude,
        "longitude": event.longitude,
        "created_at": event.created_at.isoformat(),
        "updated_at": event.updated_at.isoformat(),
        "post_count": post_count
    }
    
    await websocket_manager.broadcast({
        "type": "EVENT_UPDATE",
        "data": event_payload
    })
    
    return event_payload
