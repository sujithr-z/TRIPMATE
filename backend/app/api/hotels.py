"""Hotel search endpoint backed by Amadeus Self-Service API."""

from fastapi import APIRouter, HTTPException, Query

from app.agents.tools.search_hotels import search_hotels as search_hotels_tool

router = APIRouter(prefix="/api/hotels", tags=["hotels"])


@router.get("/search")
def search_hotels(
    city_code: str = Query(..., min_length=3, max_length=3, description="IATA city code, e.g. COK"),
    limit: int = Query(5, ge=1, le=20),
):
    try:
        return search_hotels_tool(city_code=city_code, max_results=limit)
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Hotel search provider unavailable") from exc
