"""Amazon Location Service Places v2 and Routes v2 integration (P0/P1)."""

from __future__ import annotations

import os
from typing import Any

import httpx


class AmazonLocationClient:
    """REST client for Amazon Location Service API v2 using API key authentication."""

    def __init__(
        self,
        api_key: str | None = None,
        region: str | None = None,
        timeout: float = 10.0,
        client: httpx.Client | None = None,
    ) -> None:
        self.api_key = api_key if api_key is not None else os.getenv("AMAZON_LOCATION_API_KEY", "")
        self.region = region or os.getenv("AWS_REGION", "ap-south-2")
        self.places_url = f"https://places.geo.{self.region}.amazonaws.com/v2/search-text"
        self.routes_url = f"https://routes.geo.{self.region}.amazonaws.com/v2/routes"
        self.timeout = timeout
        self._client = client

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    def _post(self, url: str, payload: dict[str, Any]) -> dict[str, Any]:
        params = {"key": self.api_key}
        if self._client is not None:
            resp = self._client.post(url, params=params, json=payload, timeout=self.timeout)
            resp.raise_for_status()
            return resp.json()
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.post(url, params=params, json=payload)
            resp.raise_for_status()
            return resp.json()

    def search_places(
        self,
        query: str,
        max_results: int = 5,
        bias_position: tuple[float, float] | None = None,
    ) -> list[dict[str, Any]]:
        if not self.is_configured:
            raise RuntimeError("AMAZON_LOCATION_API_KEY is not configured")

        payload: dict[str, Any] = {
            "QueryText": query,
            "MaxResults": max(1, min(20, max_results)),
            "Language": "en",
        }
        if bias_position is not None:
            lon, lat = bias_position
            payload["BiasPosition"] = [lon, lat]

        data = self._post(self.places_url, payload)
        results: list[dict[str, Any]] = []
        for item in data.get("ResultItems") or []:
            pos = item.get("Position") or [None, None]
            addr = item.get("Address") or {}
            results.append(
                {
                    "id": item.get("PlaceId") or "",
                    "name": item.get("Title") or query,
                    "label": addr.get("Label") or item.get("Title") or query,
                    "country": (addr.get("Country") or {}).get("Name"),
                    "region": (addr.get("Region") or {}).get("Name"),
                    "lon": pos[0] if len(pos) > 0 else None,
                    "lat": pos[1] if len(pos) > 1 else None,
                    "categories": [c.get("Name") for c in (item.get("Categories") or []) if c.get("Name")],
                    "source": "amazon-location",
                }
            )
        return results

    def calculate_route(
        self,
        origin: tuple[float, float],
        destination: tuple[float, float],
        travel_mode: str = "Car",
    ) -> dict[str, Any]:
        """Calculate a route between two (lat, lon) pairs."""
        if not self.is_configured:
            raise RuntimeError("AMAZON_LOCATION_API_KEY is not configured")

        origin_lat, origin_lon = origin
        dest_lat, dest_lon = destination
        mode = travel_mode if travel_mode in {"Car", "Pedestrian", "Scooter", "Truck"} else "Car"

        payload = {
            "Origin": [origin_lon, origin_lat],
            "Destination": [dest_lon, dest_lat],
            "TravelMode": mode,
            "LegGeometryFormat": "Simple",
        }
        data = self._post(self.routes_url, payload)
        routes = data.get("Routes") or []
        if not routes:
            return {"distance_km": 0.0, "duration_minutes": 0.0, "travel_mode": mode, "legs": [], "source": "amazon-location"}

        route = routes[0]
        summary = route.get("Summary") or {}
        distance_m = float(summary.get("Distance", 0.0) or 0.0)
        duration_s = float(summary.get("Duration", 0.0) or 0.0)
        return {
            "distance_km": round(distance_m / 1000.0, 2),
            "duration_minutes": round(duration_s / 60.0, 1),
            "travel_mode": mode,
            "legs": route.get("Legs") or [],
            "source": "amazon-location",
        }
