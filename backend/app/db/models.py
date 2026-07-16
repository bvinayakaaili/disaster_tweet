from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.db.session import Base

def utc_now():
    return datetime.now(timezone.utc)

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    hashed_password = Column(String(100), nullable=False)
    role = Column(String(20), default="Viewer", nullable=False)  # Viewer, Responder, Admin
    created_at = Column(DateTime, default=utc_now)


class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    category = Column(String(50), nullable=False)  # Fire, Flood, Earthquake, etc.
    severity = Column(String(20), default="Low", nullable=False)  # Low, Medium, High, Critical
    status = Column(String(20), default="Active", nullable=False)  # Active, Resolved
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    created_at = Column(DateTime, default=utc_now)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)

    posts = relationship("Post", back_populates="event")
    alerts = relationship("Alert", back_populates="event")


class Post(Base):
    __tablename__ = "posts"

    id = Column(Integer, primary_key=True, index=True)
    text = Column(Text, nullable=False)
    source = Column(String(20), default="Simulated", nullable=False)  # Twitter, Simulated
    username = Column(String(50), nullable=False)
    location_name = Column(String(100), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    created_at = Column(DateTime, default=utc_now)
    
    event_id = Column(Integer, ForeignKey("events.id"), nullable=True)

    event = relationship("Event", back_populates="posts")
    images = relationship("Image", back_populates="post", cascade="all, delete-orphan")
    prediction = relationship("DisasterPrediction", uselist=False, back_populates="post", cascade="all, delete-orphan")
    locations = relationship("Location", back_populates="post", cascade="all, delete-orphan")
    alerts = relationship("Alert", back_populates="post", cascade="all, delete-orphan")


class Image(Base):
    __tablename__ = "images"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("posts.id"), nullable=False)
    file_path = Column(String(255), nullable=False)
    predicted_class = Column(String(50), nullable=True)
    confidence = Column(Float, nullable=True)
    created_at = Column(DateTime, default=utc_now)

    post = relationship("Post", back_populates="images")


class DisasterPrediction(Base):
    __tablename__ = "disaster_predictions"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("posts.id"), nullable=False)
    nlp_category = Column(String(50), nullable=False)
    nlp_confidence = Column(Float, nullable=False)
    cv_category = Column(String(50), nullable=True)
    cv_confidence = Column(Float, nullable=True)
    fused_category = Column(String(50), nullable=False)
    fused_confidence = Column(Float, nullable=False)
    severity = Column(String(20), nullable=False)  # Low, Medium, High, Critical
    is_disaster = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=utc_now)

    post = relationship("Post", back_populates="prediction")


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id"), nullable=True)
    post_id = Column(Integer, ForeignKey("posts.id"), nullable=False)
    message = Column(String(255), nullable=False)
    severity = Column(String(20), nullable=False)  # Low, Medium, High, Critical
    is_acknowledged = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=utc_now)

    event = relationship("Event", back_populates="alerts")
    post = relationship("Post", back_populates="alerts")


class Location(Base):
    __tablename__ = "locations"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("posts.id"), nullable=False)
    entity_name = Column(String(100), nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)

    post = relationship("Post", back_populates="locations")


class ProcessedArticle(Base):
    __tablename__ = "processed_articles"

    id = Column(Integer, primary_key=True, index=True)
    article_url = Column(String(500), unique=True, index=True, nullable=False)
    published_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utc_now)

