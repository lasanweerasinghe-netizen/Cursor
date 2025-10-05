from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class RefundRequestCreate(BaseModel):
    booking_id: int
    reason: str
    amount: float


class RefundDecision(BaseModel):
    status: str  # approved or rejected


class RefundOut(BaseModel):
    id: int
    booking_id: int
    requested_by_id: int
    reason: str
    amount: float
    status: str
    created_at: datetime
    decided_by_id: Optional[int]
    decided_at: Optional[datetime]

    class Config:
        from_attributes = True
