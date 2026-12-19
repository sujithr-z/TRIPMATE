"""OpenStreetMap / Overpass API integration for POIs and attractions (P1)."""

from __future__ import annotations

import os
from typing import Any

import httpx


class OverpassClient:
    """Queries Overpass API for tourist attractions, beaches, viewpoints, and cafes."""

    def __init__(
        self,
        base_url: str | None = None,
        api_key: str | None = None,
        timeout: float = 12.0,
        client: httpx.Client | None = None,
    ) -> None:
        raw_base = base_url or os.getenv("OVERPASS_API_BASE_URL", "https://overpass-api.de/api/interpreter")
        cleaned = raw_base.rstrip("/")
        self.base_url = cleaned if cleaned.endswith("/interpreter") else f"{cleaned}/interpreter"
        self.api_key = api_key if api_key is not None else os.getenv("OVERPASS_API_KEY", "")
        self.timeout = timeout
        self._client = client

    def search_pois(
        self,
        lat: float,
        lon: float,
        radius_m: int = 5000,
        limit: int = 10,
    ) -> list[dict[str, Any]]:
        radius = max(500, min(25000, radius_m))
        query = (
            f"[out:json][timeout:10];"
            f"("
            f'node["tourism"~"attraction|viewpoint|museum|beach"]["name"](around:{radius},{lat},{lon});'
            f'node["natural"="beach"]["name"](around:{radius},{lat},{lon});'
            f'node["amenity"="cafe"]["name"](around:{radius},{lat},{lon});'
            f");"
            f"out body {limit};"
        )
        headers: dict[str, str] = {"User-Agent": "TripMate/0.1 (AI Travel Planner)"}
        if self.api_key and self.api_key not in self.base_url:
            headers["Authorization"] = f"Bearer {self.api_key}"

        if self._client is not None:
            resp = self._client.post(
                self.base_url,
                data={"data": query},
                headers=headers,
                timeout=self.timeout,
            )
            resp.raise_for_status()
            data = resp.json()
        else:
            with httpx.Client(timeout=self.timeout) as client:
                resp = client.post(self.base_url, data={"data": query}, headers=headers)
                resp.raise_for_status()
                data = resp.json()

        pois: list[dict[str, Any]] = []
        for elem in (data.get("elements") or [])[:limit]:
            tags = elem.get("tags") or {}
            name = tags.get("name")
            if not name:
                continue
            category = tags.get("tourism") or tags.get("natural") or tags.get("amenity") or "poi"
            pois.append(
                {
                    "id": str(elem.get("id")),
                    "name": name,
                    "category": category,
                    "lat": elem.get("lat"),
                    "lon": elem.get("lon"),
                    "description": tags.get("description") or tags.get("wikidata") or "",
                    "source": "overpass",
                }
            )
        return pois
