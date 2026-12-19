"""Bookings endpoints — enforces explicit user confirmation before any reservation."""

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.agents.tools.initiate_booking import initiate_booking as initiate_booking_tool
from app.database.repository import BookingRepository

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


class CreateBookingBody(BaseModel):
    trip_id: str = Field(min_length=1)
    provider: str = Field(min_length=1)
    item_type: Literal["flight", "hotel", "activity"]
    item_name: str = Field(min_length=1)
    amount: float = Field(gt=0)
    currency: str = "INR"
    user_confirmed: bool = False


def get_booking_repo() -> BookingRepository:
    return BookingRepository()


@router.post("", status_code=201)
def create_booking(
    body: CreateBookingBody,
    repo: BookingRepository = Depends(get_booking_repo),
) -> dict[str, Any]:
    try:
        return initiate_booking_tool(
            trip_id=body.trip_id,
            provider=body.provider,
            item_type=body.item_type,
            item_name=body.item_name,
            amount=body.amount,
            currency=body.currency,
            user_confirmed=body.user_confirmed,
            repository=repo,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("")
def list_bookings(
    trip_id: str | None = Query(None),
    repo: BookingRepository = Depends(get_booking_repo),
) -> dict[str, Any]:
    return {"bookings": repo.list_all(trip_id=trip_id)}


@router.get("/{booking_id}")
def get_booking(
    booking_id: str,
    repo: BookingRepository = Depends(get_booking_repo),
) -> dict[str, Any]:
    booking = repo.get(booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    return booking
