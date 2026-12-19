"""Pydantic schemas matching specs/001-ai-trip-planner/data-model.md."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, model_validator

TravelStyle = Literal["friends", "couple", "family", "alone"]


class TripRequest(BaseModel):
    destination: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    duration_days: int | None = Field(default=None, ge=1, le=14)
    budget: float | None = Field(default=None, gt=0)
    currency: str = "INR"
    travel_style: TravelStyle | None = None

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
