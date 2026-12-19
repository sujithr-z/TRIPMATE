"""Tool: search_hotels using Amadeus Self-Service API."""

from __future__ import annotations

from typing import Any

from app.integrations.amadeus import AmadeusClient


def search_hotels(
    city_code: str,
    max_results: int = 5,
    client: AmadeusClient | None = None,
) -> dict[str, Any]:
    amadeus = client or AmadeusClient()
    if not amadeus.is_configured:
        return {
            "configured": False,
            "provider": "amadeus",
            "hotels": [],
            "message": "Hotel search requires AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET.",
        }
    hotels = amadeus.search_hotels(city_code=city_code, max_results=max_results)
    return {"configured": True, "provider": "amadeus", "hotels": hotels}
