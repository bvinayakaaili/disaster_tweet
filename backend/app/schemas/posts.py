from pydantic import BaseModel
from datetime import datetime
from typing import List, Optional

class ImageBase(BaseModel):
    file_path: str
    predicted_class: Optional[str] = None
    confidence: Optional[float] = None

class ImageCreate(ImageBase):
    pass

class ImageResponse(ImageBase):
    id: int
    post_id: int
    created_at: datetime

    class Config:
        from_attributes = True

class PredictionBase(BaseModel):
    nlp_category: str
    nlp_confidence: float
    cv_category: Optional[str] = None
    cv_confidence: Optional[float] = None
    fused_category: str
    fused_confidence: float
    severity: str
    is_disaster: bool

class PredictionResponse(PredictionBase):
    id: int
    post_id: int
    created_at: datetime

    class Config:
        from_attributes = True

class LocationBase(BaseModel):
    entity_name: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class LocationResponse(LocationBase):
    id: int
    post_id: int

    class Config:
        from_attributes = True

class PostBase(BaseModel):
    text: str
    source: str
    username: str
    location_name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class PostCreate(PostBase):
    images: Optional[List[ImageCreate]] = []

class PostResponse(PostBase):
    id: int
    created_at: datetime
    event_id: Optional[int] = None
    images: List[ImageResponse] = []
    prediction: Optional[PredictionResponse] = None
    locations: List[LocationResponse] = []

    class Config:
        from_attributes = True
