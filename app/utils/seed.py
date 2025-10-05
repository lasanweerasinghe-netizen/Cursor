from sqlalchemy.orm import Session
from datetime import datetime, timedelta

from app.auth.security import get_password_hash
from app.db.database import SessionLocal, init_db
from app.models.entities import (
    User,
    UserRole,
    Train,
    TrainUpdate,
    Booking,
)


def seed() -> None:
    init_db()
    db: Session = SessionLocal()
    try:
        # Users
        if not db.query(User).filter_by(email="passenger@example.com").first():
            passenger = User(
                email="passenger@example.com",
                full_name="Passenger One",
                hashed_password=get_password_hash("pass1234"),
                role=UserRole.passenger,
            )
            db.add(passenger)
        else:
            passenger = db.query(User).filter_by(email="passenger@example.com").first()

        if not db.query(User).filter_by(email="cse@example.com").first():
            cse = User(
                email="cse@example.com",
                full_name="CSE One",
                hashed_password=get_password_hash("cse1234"),
                role=UserRole.cse,
            )
            db.add(cse)
        else:
            cse = db.query(User).filter_by(email="cse@example.com").first()

        # Trains
        train = db.query(Train).filter_by(train_number="12345").first()
        if not train:
            train = Train(train_number="12345", name="Express A", origin="City A", destination="City B")
            db.add(train)
            db.flush()

        # Train updates
        if not db.query(TrainUpdate).filter(TrainUpdate.train_id == train.id).first():
            db.add(
                TrainUpdate(
                    train_id=train.id,
                    status="On Time",
                    details="Departing as scheduled",
                )
            )
            db.add(
                TrainUpdate(
                    train_id=train.id,
                    status="Delayed",
                    updated_at=datetime.utcnow() + timedelta(minutes=30),
                    details="Technical check",
                )
            )

        # Bookings
        if not db.query(Booking).filter_by(pnr="PNR001").first():
            booking = Booking(user_id=passenger.id, train_id=train.id, pnr="PNR001", seat="A1", fare=99.0)
            db.add(booking)

        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    seed()
