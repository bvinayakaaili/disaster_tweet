import os
import re
import uuid
import shutil
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import List, Optional
from app.db.session import get_db
from app.db.models import Post, DisasterPrediction, Image
from app.schemas.posts import PostResponse, PostCreate
from app.services.simulator import simulator

router = APIRouter()
UPLOAD_DIR = os.path.join("static", "uploads")

@router.get("", response_model=List[PostResponse])
def get_posts(
    category: Optional[str] = None,
    severity: Optional[str] = None,
    event_id: Optional[int] = None,
    source: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
    db: Session = Depends(get_db)
):
    query = db.query(Post).outerjoin(DisasterPrediction)
    
    if category:
        query = query.filter(DisasterPrediction.fused_category == category)
    if severity:
        query = query.filter(DisasterPrediction.severity == severity)
    if event_id:
        query = query.filter(Post.event_id == event_id)
    if source:
        query = query.filter(Post.source == source)
    if search:
        query = query.filter(Post.text.ilike(f"%{search}%"))
        
    posts = query.order_by(desc(Post.created_at)).offset(offset).limit(limit).all()
    return posts

@router.get("/{post_id}", response_model=PostResponse)
def get_post(post_id: int, db: Session = Depends(get_db)):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return post

@router.post("/ingest", response_model=PostResponse)
async def ingest_manual_post(
    post_in: PostCreate,
    db: Session = Depends(get_db)
):
    """
    Manually inject a custom crisis post. It will run through NLP, CV, Multi-modal fusion, 
    DBSCAN event clustering, alert checking, and WebSocket broadcasts just like a live tweet stream.
    """
    # If the user provided images, we pick the first one's filepath
    image_filename = None
    if post_in.images and len(post_in.images) > 0:
        # Extract filename from path
        image_filename = os.path.basename(post_in.images[0].file_path)

    # Ingest the post
    post = await simulator.ingest_and_process_post(
        db=db,
        text=post_in.text,
        username=post_in.username,
        source=post_in.source,
        image_filename=image_filename,
        latitude=post_in.latitude,
        longitude=post_in.longitude,
        location_name=post_in.location_name
    )
    return post

@router.post("/upload-image")
async def upload_image(file: UploadFile = File(...)):
    """
    Uploads an image asset to static uploads, returning the path for post ingestion.
    """
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    file_ext = os.path.splitext(file.filename)[1]
    base_name = os.path.splitext(file.filename)[0]
    clean_base = re.sub(r'[^a-zA-Z0-9_\-]', '', base_name)
    unique_filename = f"{clean_base}_{uuid.uuid4()}{file_ext}"
    dest_path = os.path.join(UPLOAD_DIR, unique_filename)
    
    try:
        with open(dest_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Could not save file: {str(e)}")
        
    return {
        "filename": unique_filename,
        "file_path": f"/static/uploads/{unique_filename}"
    }
