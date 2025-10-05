from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class ConcernCreate(BaseModel):
    booking_id: Optional[int] = None
    subject: str
    description: str


class ConcernUpdate(BaseModel):
    status: Optional[str] = None
    resolution: Optional[str] = None
    handled_by_id: Optional[int] = None


class ConcernOut(BaseModel):
    id: int
    passenger_id: int
    booking_id: Optional[int]
    subject: str
    description: str
    status: str
    created_at: datetime
    updated_at: datetime
    resolution: Optional[str]
    handled_by_id: Optional[int]

    class Config:
        from_attributes = True
