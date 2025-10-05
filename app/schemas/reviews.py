from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class ReviewCreate(BaseModel):
    train_id: int
    rating: int
    comment: Optional[str] = None


class ReviewOut(BaseModel):
    id: int
    user_id: int
    train_id: int
    rating: int
    comment: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True
