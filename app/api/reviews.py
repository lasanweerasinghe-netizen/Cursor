from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.db.database import get_db
from app.models.entities import Review, Train, User
from app.schemas.reviews import ReviewCreate, ReviewOut

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.post("/", response_model=ReviewOut)
async def create_review(
    payload: ReviewCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    train = db.get(Train, payload.train_id)
    if not train:
        raise HTTPException(status_code=404, detail="Train not found")

    review = Review(user_id=current_user.id, train_id=payload.train_id, rating=payload.rating, comment=payload.comment)
    db.add(review)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=400, detail="You have already reviewed this train")
    db.refresh(review)
    return review


@router.get("/", response_model=List[ReviewOut])
async def list_my_reviews(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    return db.query(Review).filter(Review.user_id == current_user.id).all()
