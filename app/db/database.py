from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from typing import Generator

from app.utils.settings import settings


class Base(DeclarativeBase):
    pass


def create_sqlalchemy_engine():
    database_url = settings.database_url
    if database_url.startswith("sqlite"):  # pragma: no cover - simple branch
        return create_engine(database_url, connect_args={"check_same_thread": False})
    return create_engine(database_url)


engine = create_sqlalchemy_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def init_db() -> None:
    # Imported lazily to avoid circulars
    from app.models.entities import (  # noqa: F401
        User,
        Train,
        TrainUpdate,
        Booking,
        Concern,
        InquiryLog,
        Review,
        RefundRequest,
    )

    Base.metadata.create_all(bind=engine)


# Dependency

def get_db() -> Generator:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()