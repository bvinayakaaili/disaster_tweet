from pydantic import BaseModel
from datetime import datetime
from typing import Optional

class AlertBase(BaseModel):
    message: str
    severity: str
    is_acknowledged: bool = False

class AlertCreate(AlertBase):
    event_id: Optional[int] = None
    post_id: int

class AlertResponse(AlertBase):
    id: int
    event_id: Optional[int] = None
    post_id: int
    created_at: datetime

    class Config:
        from_attributes = True
