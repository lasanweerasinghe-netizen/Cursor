from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.db.database import get_db
from app.models.entities import Booking, User, UserRole

router = APIRouter(prefix="/bookings", tags=["bookings"])


@router.get("/", response_model=List[dict])
async def list_my_bookings(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    bookings = (
        db.query(Booking)
        .filter(Booking.user_id == current_user.id)
        .order_by(Booking.booked_at.desc())
        .all()
    )
    # Quick shape for demo; schemas can be added later if needed
    return [
        {
            "id": b.id,
            "pnr": b.pnr,
            "train_id": b.train_id,
            "seat": b.seat,
            "fare": b.fare,
            "booked_at": b.booked_at,
        }
        for b in bookings
    ]


@router.get("/search", response_model=List[dict])
async def search_bookings(
    pnr: str = Query(..., min_length=3),
    db: Annotated[Session, Depends(get_db)] = None,
    current_user: Annotated[User, Depends(get_current_user)] = None,
):
    query = db.query(Booking).filter(Booking.pnr.ilike(f"%{pnr}%"))
    if current_user.role == UserRole.passenger:
        query = query.filter(Booking.user_id == current_user.id)
    results = query.order_by(Booking.booked_at.desc()).all()
    return [
        {
            "id": b.id,
            "pnr": b.pnr,
            "train_id": b.train_id,
            "seat": b.seat,
            "fare": b.fare,
            "booked_at": b.booked_at,
            "user_id": b.user_id,
        }
        for b in results
    ]
