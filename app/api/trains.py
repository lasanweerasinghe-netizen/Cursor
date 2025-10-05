from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.db.database import get_db
from app.models.entities import Train, TrainUpdate, User, UserRole
from app.schemas.common import TrainOut, TrainUpdateOut

router = APIRouter(prefix="/trains", tags=["trains"])


@router.get("/", response_model=List[TrainOut])
async def list_trains(db: Annotated[Session, Depends(get_db)], current_user: Annotated[User, Depends(get_current_user)]):
    return db.query(Train).all()


@router.get("/{train_id}/updates", response_model=List[TrainUpdateOut])
async def list_train_updates(
    train_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    train = db.get(Train, train_id)
    if not train:
        raise HTTPException(status_code=404, detail="Train not found")
    return (
        db.query(TrainUpdate)
        .filter(TrainUpdate.train_id == train_id)
        .order_by(TrainUpdate.updated_at.desc())
        .all()
    )


@router.post("/{train_id}/updates", response_model=TrainUpdateOut)
async def create_train_update(
    train_id: int,
    payload: TrainUpdateOut,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    if current_user.role != UserRole.cse:
        raise HTTPException(status_code=403, detail="CSE role required")
    train = db.get(Train, train_id)
    if not train:
        raise HTTPException(status_code=404, detail="Train not found")
    record = TrainUpdate(train_id=train_id, status=payload.status, details=payload.details)
    db.add(record)
    db.commit()
    db.refresh(record)
    return record
