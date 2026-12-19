"""Destination search, weather, Wikimedia photos, routing, and 3D scene manifest endpoints."""

from fastapi import APIRouter, HTTPException, Query

from app.agents.tools import calculate_route, get_3d_destination, get_weather, search_destinations
from app.integrations.overpass import OverpassClient
from app.integrations.wikimedia import WikimediaClient

router = APIRouter(prefix="/api/destinations", tags=["destinations"])


@router.get("/search")
def destinations_search(
    q: str = Query(..., min_length=1, description="Destination search query"),
    limit: int = Query(5, ge=1, le=20),
):
    try:
        results = search_destinations.search_destinations(query=q, max_results=limit)
        return {"query": q, "results": results}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Destination search provider unavailable") from exc


@router.get("/weather")
def destinations_weather(
    lat: float | None = Query(None, ge=-90, le=90),
    lon: float | None = Query(None, ge=-180, le=180),
    destination: str | None = Query(None),
    days: int = Query(5, ge=1, le=14),
):
    try:
        return get_weather.get_weather(lat=lat, lon=lon, destination=destination, days=days)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Weather provider unavailable") from exc


@router.get("/photos")
def destinations_photos(
    q: str = Query(..., min_length=1, description="Place name for Wikimedia Commons photos"),
    limit: int = Query(6, ge=1, le=15),
):
    try:
        wiki = WikimediaClient()
        photos = wiki.search_photos(query=q, limit=limit)
        summary = None
        try:
            summary = wiki.get_summary(q)
        except Exception:
            summary = None
        return {"query": q, "summary": summary, "photos": photos}
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Wikimedia photo provider unavailable") from exc


@router.get("/pois")
def destinations_pois(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    radius_m: int = Query(5000, ge=500, le=25000),
    limit: int = Query(10, ge=1, le=25),
):
    try:
        client = OverpassClient()
        pois = client.search_pois(lat=lat, lon=lon, radius_m=radius_m, limit=limit)
        return {"lat": lat, "lon": lon, "pois": pois}
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Overpass POI provider unavailable") from exc


@router.get("/route")
def destinations_route(
    origin_lat: float = Query(..., ge=-90, le=90),
    origin_lon: float = Query(..., ge=-180, le=180),
    dest_lat: float = Query(..., ge=-90, le=90),
    dest_lon: float = Query(..., ge=-180, le=180),
    travel_mode: str = Query("Car"),
):
    try:
        return calculate_route.calculate_route(
            origin_lat=origin_lat,
            origin_lon=origin_lon,
            dest_lat=dest_lat,
            dest_lon=dest_lon,
            travel_mode=travel_mode,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Routing provider unavailable") from exc


@router.get("/{destination_id}/3d")
def get_destination_3d(destination_id: str):
    try:
        return get_3d_destination.get_3d_destination(destination_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail="3D destination manifest unavailable") from exc
