from datetime import datetime
from typing import Annotated, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user, require_cse, require_passenger
from app.db.database import get_db
from app.models.entities import Concern, ConcernStatus, User, UserRole
from app.schemas.concerns import ConcernCreate, ConcernOut, ConcernUpdate

router = APIRouter(prefix="/concerns", tags=["concerns"])


@router.post("/", response_model=ConcernOut)
async def create_concern(
    payload: ConcernCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(require_passenger)],
):
    concern = Concern(
        passenger_id=current_user.id,
        booking_id=payload.booking_id,
        subject=payload.subject,
        description=payload.description,
        status=ConcernStatus.open,
    )
    db.add(concern)
    db.commit()
    db.refresh(concern)
    return concern


@router.get("/", response_model=List[ConcernOut])
async def list_my_concerns(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    status_filter: Optional[str] = Query(None),
):
    query = db.query(Concern)
    if current_user:
        if current_user.role == UserRole.passenger:
            query = query.filter(Concern.passenger_id == current_user.id)
        # CSE sees all
    if status_filter:
        try:
            status_enum = ConcernStatus(status_filter)
            query = query.filter(Concern.status == status_enum)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid status")
    return query.order_by(Concern.created_at.desc()).all()


@router.patch("/{concern_id}", response_model=ConcernOut)
async def update_concern(
    concern_id: int,
    payload: ConcernUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
):
    concern = db.get(Concern, concern_id)
    if not concern:
        raise HTTPException(status_code=404, detail="Concern not found")

    if current_user.role.value == "passenger":
        if concern.passenger_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not your concern")
        if payload.status is not None or payload.handled_by_id is not None:
            raise HTTPException(status_code=403, detail="Passengers cannot update status/assignee")
        if payload.resolution is not None:
            raise HTTPException(status_code=403, detail="Passengers cannot set resolution")
        # allow passengers to edit description/subject in open status only
        if concern.status != ConcernStatus.open:
            raise HTTPException(status_code=400, detail="Cannot edit non-open concern")
        if payload.subject is not None:
            concern.subject = payload.subject
        if payload.description is not None:
            concern.description = payload.description

    elif current_user.role == UserRole.cse:
        # CSE can update status, resolution, and self-assign
        if payload.status is not None:
            try:
                concern.status = ConcernStatus(payload.status)
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid status")
        if payload.resolution is not None:
            concern.resolution = payload.resolution
        if payload.handled_by_id is not None:
            concern.handled_by_id = payload.handled_by_id

    concern.updated_at = datetime.utcnow()
    db.add(concern)
    db.commit()
    db.refresh(concern)
    return concern
