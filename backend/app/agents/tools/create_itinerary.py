"""Validated create_itinerary tool matching specs/001-ai-trip-planner/data-model.md."""

from typing import Any

from pydantic import BaseModel, Field

from app.schemas import ItineraryPlan, TripRequest

TOOL_SPEC: dict[str, Any] = {
    "name": "create_itinerary",
    "description": "Return exactly 3 distinct day-by-day itinerary plans for a complete TripRequest.",
    "input_schema": {
        "type": "object",
        "properties": {
            "plans": {
                "type": "array",
                "minItems": 3,
                "maxItems": 3,
                "items": {
                    "type": "object",
                    "properties": {
                        "id": {"type": "string"},
                        "title": {"type": "string"},
                        "summary": {"type": "string"},
                        "days": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "day_number": {"type": "integer"},
                                    "place_name": {"type": "string"},
                                    "description": {"type": "string"},
                                    "emoji": {"type": "string"},
                                    "colors": {
                                        "type": "array",
                                        "items": {"type": "string"},
                                        "minItems": 2,
                                        "maxItems": 2,
                                    },
                                },
                                "required": [
                                    "day_number",
                                    "place_name",
                                    "description",
                                    "emoji",
                                    "colors",
                                ],
                            },
                        },
                    },
                    "required": ["id", "title", "summary", "days"],
                },
            }
        },
        "required": ["plans"],
    },
}


class CreateItineraryArgs(BaseModel):
    plans: list[ItineraryPlan] = Field(min_length=3, max_length=3)


def create_itinerary(args: dict[str, Any], trip_request: TripRequest) -> list[ItineraryPlan]:
    """Validate LLM-supplied itinerary tool arguments using Pydantic."""
    parsed = CreateItineraryArgs.model_validate(args)
    expected_days = trip_request.duration_days
    if expected_days is not None:
        for plan in parsed.plans:
            if len(plan.days) != expected_days:
                raise ValueError(
                    f"Plan '{plan.id}' has {len(plan.days)} days; expected {expected_days}"
                )
    return parsed.plans
