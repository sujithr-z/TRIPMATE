"""Trips CRUD endpoints backed by DynamoDB (or in-memory fallback for local dev)."""

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.database.repository import TripRepository
from app.schemas import ItineraryPlan, TripRequest

router = APIRouter(prefix="/api/trips", tags=["trips"])


class CreateTripBody(BaseModel):
    title: str = Field(min_length=1)
    user_id: str = "demo_user"
    trip_request: TripRequest
    selected_plan: ItineraryPlan | None = None
    notes: str | None = None


def get_trip_repo() -> TripRepository:
    return TripRepository()


@router.post("", status_code=201)
def create_trip(
    body: CreateTripBody,
    repo: TripRepository = Depends(get_trip_repo),
) -> dict[str, Any]:
    return repo.create(body.model_dump())


@router.get("")
def list_trips(
    user_id: str | None = Query(None),
    repo: TripRepository = Depends(get_trip_repo),
) -> dict[str, Any]:
    return {"trips": repo.list_all(user_id=user_id)}


@router.get("/{trip_id}")
def get_trip(
    trip_id: str,
    repo: TripRepository = Depends(get_trip_repo),
) -> dict[str, Any]:
    trip = repo.get(trip_id)
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    return trip


@router.delete("/{trip_id}")
def delete_trip(
    trip_id: str,
    repo: TripRepository = Depends(get_trip_repo),
) -> dict[str, Any]:
    deleted = repo.delete(trip_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Trip not found")
    return {"deleted": True, "trip_id": trip_id}
