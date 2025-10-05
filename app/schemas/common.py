from datetime import datetime
from pydantic import BaseModel, EmailStr
from typing import Optional


class UserBase(BaseModel):
    email: EmailStr
    full_name: str


class UserOut(UserBase):
    id: int
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class TrainOut(BaseModel):
    id: int
    train_number: str
    name: str
    origin: str
    destination: str

    class Config:
        from_attributes = True


class TrainUpdateOut(BaseModel):
    id: int
    train_id: int
    status: str
    updated_at: datetime
    details: Optional[str] = None

    class Config:
        from_attributes = True
