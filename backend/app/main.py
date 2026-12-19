"""FastAPI application entrypoint and AWS Lambda (Mangum) handler."""

import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from mangum import Mangum


def _load_local_env() -> None:
    """Load backend/.env for local development without overriding existing env vars."""
    if os.getenv("AWS_LAMBDA_FUNCTION_NAME"):
        return
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if not env_path.is_file():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        os.environ.setdefault(key.strip(), val.strip().strip('"').strip("'"))


_load_local_env()

from app.api import bookings, chat, destinations, flights, hotels, itinerary, trips

app = FastAPI(title="TripMate API", version="0.1.0")

allowed_origins = os.getenv("CORS_ALLOW_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in allowed_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {"status": "ok"}


# Active P0 planner routers
app.include_router(chat.router)
app.include_router(itinerary.router)

# Domain API routers
app.include_router(trips.router)
app.include_router(destinations.router)
app.include_router(flights.router)
app.include_router(hotels.router)
app.include_router(bookings.router)

# AWS Lambda handler
handler = Mangum(app)
