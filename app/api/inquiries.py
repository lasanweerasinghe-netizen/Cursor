from typing import Annotated, List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.db.database import get_db
from app.models.entities import InquiryLog, User, UserRole
from app.schemas.inquiries import InquiryCreate, InquiryOut

router = APIRouter(prefix="/inquiries", tags=["inquiries"])


@router.post("/", response_model=InquiryOut)
async def create_inquiry(
    payload: InquiryCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    inquiry = InquiryLog(user_id=current_user.id, query=payload.query, response=payload.response)
    db.add(inquiry)
    db.commit()
    db.refresh(inquiry)
    return inquiry


@router.get("/", response_model=List[InquiryOut])
async def list_my_inquiries(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    return db.query(InquiryLog).filter(InquiryLog.user_id == current_user.id).order_by(InquiryLog.created_at.desc()).all()


@router.get("/all", response_model=List[InquiryOut])
async def list_all_inquiries(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    if current_user.role != UserRole.cse:
        return []
    return db.query(InquiryLog).order_by(InquiryLog.created_at.desc()).all()
