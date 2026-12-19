"""Tool: get_weather using Open-Meteo forecast API."""

from __future__ import annotations

from typing import Any

from app.integrations.open_meteo import OpenMeteoClient


def get_weather(
    lat: float | None = None,
    lon: float | None = None,
    destination: str | None = None,
    days: int = 5,
    client: OpenMeteoClient | None = None,
) -> dict[str, Any]:
    om = client or OpenMeteoClient()
    resolved_name = destination
    if lat is None or lon is None:
        if not destination or not destination.strip():
            raise ValueError("Provide either (lat, lon) or destination")
        matches = om.geocode(destination.strip(), count=1)
        if not matches:
            raise ValueError(f"Could not geocode destination: {destination}")
        lat = matches[0]["lat"]
        lon = matches[0]["lon"]
        resolved_name = matches[0].get("name") or destination

    forecast = om.get_forecast(float(lat), float(lon), days=days)
    if resolved_name:
        forecast["destination"] = resolved_name
    return forecast
