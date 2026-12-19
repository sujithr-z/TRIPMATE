"""Tool: search_flights using Amadeus Self-Service API."""

from __future__ import annotations

from typing import Any

from app.integrations.amadeus import AmadeusClient


def search_flights(
    origin: str,
    destination: str,
    departure_date: str,
    adults: int = 1,
    max_results: int = 5,
    client: AmadeusClient | None = None,
) -> dict[str, Any]:
    amadeus = client or AmadeusClient()
    if not amadeus.is_configured:
        return {
            "configured": False,
            "provider": "amadeus",
            "offers": [],
            "message": "Flight search requires AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET.",
        }
    offers = amadeus.search_flights(
        origin=origin,
        destination=destination,
        departure_date=departure_date,
        adults=adults,
        max_results=max_results,
    )
    return {"configured": True, "provider": "amadeus", "offers": offers}
