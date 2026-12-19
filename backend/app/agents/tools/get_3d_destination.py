"""Tool: get_3d_destination returning a Stage-1 geospatial 3D scene manifest."""

from __future__ import annotations

from typing import Any

from app.integrations.open_meteo import OpenMeteoClient
from app.integrations.overpass import OverpassClient
from app.integrations.wikimedia import WikimediaClient

# Curated preset viewpoints for flagship destinations (verified approximate city centers).
PRESET_DESTINATIONS: dict[str, dict[str, Any]] = {
    "kerala": {
        "name": "Kerala",
        "lat": 9.9312,
        "lon": 76.2673,
        "description": "Backwaters, misty Western Ghats hills, and golden Malabar beaches.",
        "viewpoints": [
            {"id": "kochi", "name": "Fort Kochi", "lat": 9.9658, "lon": 76.2421, "altitude_m": 1800, "pitch": -35},
            {"id": "munnar", "name": "Munnar Tea Hills", "lat": 10.0889, "lon": 77.0595, "altitude_m": 4500, "pitch": -30},
            {"id": "alleppey", "name": "Alleppey Backwaters", "lat": 9.4981, "lon": 76.3388, "altitude_m": 2600, "pitch": -40},
            {"id": "varkala", "name": "Varkala Cliff Beach", "lat": 8.7379, "lon": 76.7163, "altitude_m": 1600, "pitch": -32},
        ],
    },
    "goa": {
        "name": "Goa",
        "lat": 15.2993,
        "lon": 74.1240,
        "description": "Sun-drenched coastline, Portuguese heritage, and vibrant beach culture.",
        "viewpoints": [
            {"id": "panaji", "name": "Panaji & Fontainhas", "lat": 15.4909, "lon": 73.8278, "altitude_m": 2000, "pitch": -35},
            {"id": "baga", "name": "Baga & Calangute", "lat": 15.5553, "lon": 73.7517, "altitude_m": 1800, "pitch": -30},
            {"id": "palolem", "name": "Palolem Bay", "lat": 15.0100, "lon": 74.0232, "altitude_m": 1600, "pitch": -32},
        ],
    },
    "jaipur": {
        "name": "Jaipur",
        "lat": 26.9124,
        "lon": 75.7873,
        "description": "Rajasthan's Pink City of hilltop forts, palaces, and royal bazaars.",
        "viewpoints": [
            {"id": "amer", "name": "Amber Fort", "lat": 26.9855, "lon": 75.8513, "altitude_m": 1900, "pitch": -30},
            {"id": "hawa-mahal", "name": "Hawa Mahal", "lat": 26.9239, "lon": 75.8267, "altitude_m": 1200, "pitch": -40},
            {"id": "nahargarh", "name": "Nahargarh Ridge", "lat": 26.9373, "lon": 75.8155, "altitude_m": 2200, "pitch": -28},
        ],
    },
}


def get_3d_destination(
    destination_id: str,
    open_meteo_client: OpenMeteoClient | None = None,
    overpass_client: OverpassClient | None = None,
    wikimedia_client: WikimediaClient | None = None,
) -> dict[str, Any]:
    key = destination_id.strip().lower().replace("_", "-")
    if not key:
        raise ValueError("destination_id must be non-empty")

    preset = PRESET_DESTINATIONS.get(key)
    lat: float | None = preset["lat"] if preset else None
    lon: float | None = preset["lon"] if preset else None
    name = preset["name"] if preset else destination_id.replace("-", " ").title()
    description = preset["description"] if preset else ""
    viewpoints = list(preset["viewpoints"]) if preset else []

    if lat is None or lon is None:
        om = open_meteo_client or OpenMeteoClient()
        try:
            matches = om.geocode(name, count=1)
            if matches:
                lat = matches[0]["lat"]
                lon = matches[0]["lon"]
                name = matches[0].get("name") or name
        except Exception:
            pass

    if lat is None or lon is None:
        lat, lon = 9.9312, 76.2673
        verified = False
    else:
        verified = True

    if not viewpoints:
        viewpoints = [
            {
                "id": f"{key}-overview",
                "name": f"{name} Overview",
                "lat": lat,
                "lon": lon,
                "altitude_m": 3500,
                "pitch": -35,
            }
        ]

    pois: list[dict[str, Any]] = []
    try:
        ov = overpass_client or OverpassClient(timeout=6.0)
        pois = ov.search_pois(lat, lon, radius_m=6000, limit=8)
    except Exception:
        pois = []

    preview_url: str | None = None
    try:
        wiki = wikimedia_client or WikimediaClient(timeout=6.0)
        summary = wiki.get_summary(name)
        preview_url = summary.get("image_url") or summary.get("thumbnail_url")
        if not description:
            description = summary.get("extract") or ""
    except Exception:
        pass

    return {
        "destination_id": key,
        "name": name,
        "description": description,
        "stage": "geospatial_mvp",
        "verified": verified,
        "coordinates": {"lat": lat, "lon": lon},
        "preview_url": preview_url,
        "viewpoints": viewpoints,
        "pois": pois,
        "scene_assets": {
            "provider": "cesium-geospatial",
            "tileset_url": None,
            "model_url": None,
            "note": "Stage-1 geospatial 3D view using real coordinates, terrain, and POIs.",
        },
    }
