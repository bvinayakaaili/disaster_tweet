from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List

class EventBase(BaseModel):
    name: str
    category: str
    severity: str
    status: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None

class EventCreate(EventBase):
    pass

class EventUpdate(BaseModel):
    name: Optional[str] = None
    severity: Optional[str] = None
    status: Optional[str] = None

class EventResponse(EventBase):
    id: int
    created_at: datetime
    updated_at: datetime
    post_count: Optional[int] = 0

    class Config:
        from_attributes = True
