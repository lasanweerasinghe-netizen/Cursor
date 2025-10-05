from datetime import datetime
from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.db.database import get_db
from app.models.entities import Booking, RefundRequest, RefundStatus, User
from app.schemas.refunds import RefundDecision, RefundOut, RefundRequestCreate

router = APIRouter(prefix="/refunds", tags=["refunds"])


@router.post("/", response_model=RefundOut)
async def create_refund_request(
    payload: RefundRequestCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    booking = db.get(Booking, payload.booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your booking")

    refund = RefundRequest(
        booking_id=booking.id,
        requested_by_id=current_user.id,
        reason=payload.reason,
        amount=payload.amount,
        status=RefundStatus.pending,
    )
    db.add(refund)
    db.commit()
    db.refresh(refund)
    return refund


@router.get("/", response_model=List[RefundOut])
async def list_refunds(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    query = db.query(RefundRequest)
    if current_user.role.value == "passenger":
        query = query.filter(RefundRequest.requested_by_id == current_user.id)
    return query.order_by(RefundRequest.created_at.desc()).all()


@router.post("/{refund_id}/decision", response_model=RefundOut)
async def decide_refund(
    refund_id: int,
    decision: RefundDecision,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    if current_user.role.value != "cse":
        raise HTTPException(status_code=403, detail="CSE role required")

    refund = db.get(RefundRequest, refund_id)
    if not refund:
        raise HTTPException(status_code=404, detail="Refund request not found")

    if decision.status not in (RefundStatus.approved.value, RefundStatus.rejected.value):
        raise HTTPException(status_code=400, detail="Invalid decision status")

    refund.status = RefundStatus(decision.status)
    refund.decided_by_id = current_user.id
    refund.decided_at = datetime.utcnow()

    db.add(refund)
    db.commit()
    db.refresh(refund)
    return refund


@router.post("/{refund_id}/process", response_model=RefundOut)
async def process_refund(
    refund_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    if current_user.role.value != "cse":
        raise HTTPException(status_code=403, detail="CSE role required")
    refund = db.get(RefundRequest, refund_id)
    if not refund:
        raise HTTPException(status_code=404, detail="Refund request not found")
    if refund.status != RefundStatus.approved:
        raise HTTPException(status_code=400, detail="Only approved refunds can be processed")
    refund.status = RefundStatus.processed
    db.add(refund)
    db.commit()
    db.refresh(refund)
    return refund
