"""Tool: initiate_booking — enforces explicit user confirmation per Constitution Principle VII."""

from __future__ import annotations

from typing import Any

from app.database.repository import BookingRepository


def initiate_booking(
    trip_id: str,
    provider: str,
    item_type: str,
    item_name: str,
    amount: float,
    currency: str = "INR",
    user_confirmed: bool = False,
    repository: BookingRepository | None = None,
) -> dict[str, Any]:
    if not user_confirmed:
        raise PermissionError("Explicit user confirmation is required before initiating a booking.")
    if amount <= 0:
        raise ValueError("Booking amount must be greater than zero.")
    if item_type not in {"flight", "hotel", "activity"}:
        raise ValueError("item_type must be one of: flight, hotel, activity")

    repo = repository or BookingRepository()
    return repo.create(
        {
            "trip_id": trip_id,
            "provider": provider,
            "item_type": item_type,
            "item_name": item_name,
            "amount": amount,
            "currency": currency,
            "user_confirmed": True,
            "status": "awaiting_provider",
        }
    )
