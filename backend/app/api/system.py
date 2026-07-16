from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.db.models import Event
from app.services.ingestion_manager import ingestion_manager
from app.services.news_ingestion import news_ingestion_service
from app.services.simulator import simulator

router = APIRouter()

class ModeRequest(BaseModel):
    mode: str

class ModeResponse(BaseModel):
    mode: str
    last_refresh_time: Optional[str] = None
    articles_processed: Optional[int] = None
    active_events: Optional[int] = None

@router.get("/mode", response_model=ModeResponse)
async def get_mode(db: Session = Depends(get_db)):
    current_mode = ingestion_manager.get_mode()
    
    # Count of active events
    active_events = db.query(Event).filter(Event.status == "Active").count()
    
    if current_mode == "newsapi":
        last_refresh = news_ingestion_service.last_refresh_time
        processed = news_ingestion_service.articles_processed
    else:
        last_refresh = simulator.last_post_time
        processed = simulator.posts_generated
        
    return {
        "mode": current_mode,
        "last_refresh_time": last_refresh.isoformat() if last_refresh else None,
        "articles_processed": processed,
        "active_events": active_events
    }

@router.post("/mode", response_model=ModeResponse)
async def set_mode(request: ModeRequest, db: Session = Depends(get_db)):
    mode = request.mode.lower()
    if mode not in ["simulation", "newsapi"]:
        raise HTTPException(
            status_code=400, 
            detail="Invalid mode. Must be 'simulation' or 'newsapi'"
        )
    
    success = ingestion_manager.set_mode(mode)
    if not success and mode == "newsapi":
        raise HTTPException(
            status_code=400, 
            detail="Could not set mode. Check if NewsAPI is configured."
        )
    
    # Return updated status
    current_mode = ingestion_manager.get_mode()
    active_events = db.query(Event).filter(Event.status == "Active").count()
    
    if current_mode == "newsapi":
        last_refresh = news_ingestion_service.last_refresh_time
        processed = news_ingestion_service.articles_processed
    else:
        last_refresh = simulator.last_post_time
        processed = simulator.posts_generated
        
    return {
        "mode": current_mode,
        "last_refresh_time": last_refresh.isoformat() if last_refresh else None,
        "articles_processed": processed,
        "active_events": active_events
    }
