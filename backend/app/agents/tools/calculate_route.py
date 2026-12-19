"""Tool: calculate_route using Amazon Location Routes v2."""

from __future__ import annotations

from typing import Any

from app.integrations.location import AmazonLocationClient


def calculate_route(
    origin_lat: float,
    origin_lon: float,
    dest_lat: float,
    dest_lon: float,
    travel_mode: str = "Car",
    client: AmazonLocationClient | None = None,
) -> dict[str, Any]:
    loc = client or AmazonLocationClient()
    if not loc.is_configured:
        raise RuntimeError("Amazon Location Service API key is not configured")
    return loc.calculate_route(
        origin=(origin_lat, origin_lon),
        destination=(dest_lat, dest_lon),
        travel_mode=travel_mode,
    )
