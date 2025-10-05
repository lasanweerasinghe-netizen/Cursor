from fastapi import FastAPI
from app.db.database import init_db
from app.api.auth import router as auth_router
from app.api.concerns import router as concerns_router
from app.api.refunds import router as refunds_router
from app.api.bookings import router as bookings_router
from app.api.trains import router as trains_router
from app.api.reviews import router as reviews_router
from app.api.inquiries import router as inquiries_router

app = FastAPI(title="Train Ticket Management - Customer Concern Module")

@app.get("/")
def root():
    return {"status": "ok"}


@app.on_event("startup")
def on_startup() -> None:
    init_db()


app.include_router(auth_router)
app.include_router(concerns_router)
app.include_router(refunds_router)
app.include_router(bookings_router)
app.include_router(trains_router)
app.include_router(reviews_router)
app.include_router(inquiries_router)

