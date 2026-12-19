"""Tool: search_destinations using Amazon Location with Open-Meteo geocoding fallback."""

from __future__ import annotations

from typing import Any

from app.integrations.location import AmazonLocationClient
from app.integrations.open_meteo import OpenMeteoClient
from app.integrations.wikimedia import WikimediaClient


def search_destinations(
    query: str,
    max_results: int = 5,
    location_client: AmazonLocationClient | None = None,
    open_meteo_client: OpenMeteoClient | None = None,
    wikimedia_client: WikimediaClient | None = None,
) -> list[dict[str, Any]]:
    q = query.strip()
    if not q:
        raise ValueError("query must be non-empty")

    loc = location_client or AmazonLocationClient()
    results: list[dict[str, Any]] = []

    if loc.is_configured:
        try:
            results = loc.search_places(q, max_results=max_results)
        except Exception:
            results = []

    if not results:
        om = open_meteo_client or OpenMeteoClient()
        geo = om.geocode(q, count=max_results)
        results = [
            {
                "id": f"om-{idx}-{str(g.get('name', q)).lower().replace(' ', '-')}",
                "name": g.get("name") or q,
                "label": ", ".join(p for p in [g.get("name"), g.get("admin1"), g.get("country")] if p),
                "country": g.get("country"),
                "region": g.get("admin1"),
                "lat": g.get("lat"),
                "lon": g.get("lon"),
                "categories": ["destination"],
                "source": "open-meteo-geocoding",
            }
            for idx, g in enumerate(geo)
        ]

    wiki = wikimedia_client or WikimediaClient()
    if results:
        try:
            summary = wiki.get_summary(results[0]["name"])
            results[0]["summary"] = summary.get("extract") or ""
            results[0]["thumbnail_url"] = summary.get("thumbnail_url")
        except Exception:
            pass

    return results
