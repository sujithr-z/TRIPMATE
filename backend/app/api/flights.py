"""Flight search endpoint backed by Amadeus Self-Service API."""

from fastapi import APIRouter, HTTPException, Query

from app.agents.tools.search_flights import search_flights as search_flights_tool

router = APIRouter(prefix="/api/flights", tags=["flights"])


@router.get("/search")
def search_flights(
    origin: str = Query(..., min_length=3, max_length=3, description="IATA origin code, e.g. DEL"),
    destination: str = Query(..., min_length=3, max_length=3, description="IATA destination code, e.g. COK"),
    departure_date: str = Query(..., description="Departure date YYYY-MM-DD"),
    adults: int = Query(1, ge=1, le=9),
    limit: int = Query(5, ge=1, le=20),
):
    try:
        return search_flights_tool(
            origin=origin,
            destination=destination,
            departure_date=departure_date,
            adults=adults,
            max_results=limit,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Flight search provider unavailable") from exc
