"""Pydantic schemas matching specs/001-ai-trip-planner/data-model.md."""

from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, Field, BeforeValidator, model_validator

TravelStyle = Literal["friends", "couple", "family", "alone"]

# "solo" and "myself" are common user inputs that map to "alone" (the canonical
# enum value). Normalise at the schema boundary so callers don't need to know
# about the alias, and the orchestrator's extract_trip_fields() path is consistent
# with the API validation path.
_TRAVEL_STYLE_ALIASES: dict[str, TravelStyle] = {
    "solo": "alone",
    "myself": "alone",
    "by myself": "alone",
}


def _normalise_travel_style(v: object) -> object:
    if isinstance(v, str):
        return _TRAVEL_STYLE_ALIASES.get(v.lower().strip(), v)
    return v


NormalisedTravelStyle = Annotated[
    TravelStyle | None, BeforeValidator(_normalise_travel_style)
]


class TripRequest(BaseModel):
    destination: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    duration_days: int | None = Field(default=None, ge=1, le=14)
    budget: float | None = Field(default=None, gt=0)
    currency: str = "INR"
    travel_style: NormalisedTravelStyle = None

    @model_validator(mode="after")
    def validate_date_range(self) -> "TripRequest":
        if self.start_date and self.end_date:
            start = date.fromisoformat(self.start_date)
            end = date.fromisoformat(self.end_date)
            if end < start:
                raise ValueError("end_date must be greater than or equal to start_date")
        return self


class DayCard(BaseModel):
    day_number: int = Field(ge=1, le=14)
    place_name: str = Field(min_length=1)
    description: str = Field(min_length=1)
    emoji: str = Field(min_length=1)
    colors: tuple[str, str]
    coordinates: tuple[float, float] | None = Field(
        default=None,
        description="Optional WGS84 [longitude, latitude] coordinates for MapLibre.",
    )

    @model_validator(mode="after")
    def validate_coordinates(self) -> "DayCard":
        if self.coordinates is not None:
            lng, lat = self.coordinates
            if not (-180 <= lng <= 180 and -90 <= lat <= 90):
                raise ValueError("coordinates must be valid WGS84 [longitude, latitude]")
        return self


class ItineraryPlan(BaseModel):
    id: str
    title: str
    summary: str
    days: list[DayCard] = Field(min_length=1)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1)
    trip_request: TripRequest = Field(default_factory=TripRequest)


class ChatResponse(BaseModel):
    status: Literal["needs_info", "ready", "error"]
    missing_fields: list[str] = Field(default_factory=list)
    follow_up_question: str | None = None
    trip_request: TripRequest
    plans: list[ItineraryPlan] | None = None
    message: str | None = None
