import os
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import engine, Base, get_db
from app.db.models import User
from app.core import security
from app.api import auth, posts, events, alerts, analytics, system
from app.services.websocket_manager import websocket_manager
from app.services.simulator import simulator
from app.services.news_ingestion import news_ingestion_service
from app.services.ingestion_manager import ingestion_manager

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Multi-Modal AI Pipeline for Real-time Disaster Monitoring & Event Clustering",
    version="1.0.0"
)

# CORS configurations
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create static upload directory and mount it
UPLOAD_DIR = os.path.join("static", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")

# Include Routers
app.include_router(auth.router, prefix=f"{settings.API_V1_STR}/auth", tags=["Authentication"])
app.include_router(posts.router, prefix=f"{settings.API_V1_STR}/posts", tags=["Posts"])
app.include_router(events.router, prefix=f"{settings.API_V1_STR}/events", tags=["Events"])
app.include_router(alerts.router, prefix=f"{settings.API_V1_STR}/alerts", tags=["Alerts"])
app.include_router(analytics.router, prefix=f"{settings.API_V1_STR}/analytics", tags=["Analytics"])
app.include_router(system.router, prefix=f"{settings.API_V1_STR}/system", tags=["System"])

def seed_users(db: Session):
    # Create default Admin
    admin_user = db.query(User).filter(User.username == "admin").first()
    if not admin_user:
        db.add(User(
            username="admin",
            hashed_password=security.get_password_hash("admin123"),
            role="Admin"
        ))
    
    # Create default Responder
    responder_user = db.query(User).filter(User.username == "responder").first()
    if not responder_user:
        db.add(User(
            username="responder",
            hashed_password=security.get_password_hash("responder123"),
            role="Responder"
        ))
    db.commit()

@app.on_event("startup")
def startup_event():
    # Construct DB tables if not present
    Base.metadata.create_all(bind=engine)
    
    # Seed initial test roles
    db = next(get_db())
    seed_users(db)
    db.close()
    
    # Start dynamic ingestion
    ingestion_manager.startup()

@app.on_event("shutdown")
def shutdown_event():
    # Stop ingestion tasks
    simulator.stop()
    news_ingestion_service.stop()

@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "docs_url": "/docs",
        "mock_mode": settings.MOCK_AI_MODELS
    }

# WebSocket route
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket_manager.connect(websocket)
    try:
        while True:
            # Maintain connection alive and listen for ping/messages
            data = await websocket.receive_text()
            # Simple Echo ping/pong
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        websocket_manager.disconnect(websocket)
    except Exception as e:
        print(f"[WebSocket] Error: {e}")
        websocket_manager.disconnect(websocket)
