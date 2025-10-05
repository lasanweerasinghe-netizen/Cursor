from datetime import datetime
from pydantic import BaseModel


class InquiryCreate(BaseModel):
    query: str
    response: str | None = None


class InquiryOut(BaseModel):
    id: int
    user_id: int
    query: str
    response: str | None
    created_at: datetime

    class Config:
        from_attributes = True
