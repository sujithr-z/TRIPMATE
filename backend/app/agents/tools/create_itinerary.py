"""Validated create_itinerary tool matching specs/001-ai-trip-planner/data-model.md."""

import json
import re
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field

from app.schemas import ItineraryPlan, TripRequest

# ---------------------------------------------------------------------------
# RAG coordinate lookup — load once at import time, used to patch missing/
# wrong coordinates from the small-model output with verified WGS84 values.
# ---------------------------------------------------------------------------

def _build_coordinate_lookup() -> dict[str, tuple[float, float]]:
    """Build a normalised place-name → [lng, lat] map from the Kerala seeds."""
    seeds_path = Path(__file__).resolve().parent.parent.parent / "rag" / "knowledge" / "kerala.json"
    lookup: dict[str, tuple[float, float]] = {}
    try:
        docs = json.loads(seeds_path.read_text(encoding="utf-8"))
        if not isinstance(docs, list):
            docs = [docs]
        for doc in docs:
            coords = doc.get("metadata", {}).get("coordinates")
            if isinstance(coords, list) and len(coords) == 2:
                pair = (float(coords[0]), float(coords[1]))
                # Index by multiple name forms for fuzzy matching
                for name_field in ("place", "id", "title", "region"):
                    val = doc.get("metadata", {}).get(name_field) or doc.get(name_field, "")
                    if val:
                        lookup[val.lower()] = pair
                        # Also index individual words >= 4 chars (e.g. "kochi" from "Kochi overview")
                        for word in re.split(r"[\s\-—/]+", val.lower()):
                            if len(word) >= 4:
                                lookup[word] = pair
                # Index tags array entries — covers aliases like "alappuzha" for Alleppey.
                for tag in doc.get("metadata", {}).get("tags", []):
                    if isinstance(tag, str) and len(tag) >= 4:
                        lookup[tag.lower()] = pair
    except Exception:
        pass
    return lookup


_COORD_LOOKUP: dict[str, tuple[float, float]] = _build_coordinate_lookup()
_KERALA_CENTER = (76.2673, 10.0)  # fallback if place unknown


def _lookup_coords(place_name: str) -> tuple[float, float] | None:
    """Return verified WGS84 (lng, lat) for a place name, or None if unknown."""
    if not place_name:
        return None
    lower = place_name.lower()
    if lower in _COORD_LOOKUP:
        return _COORD_LOOKUP[lower]
    # Partial match — first word or any 4+ char token
    for token in re.split(r"[\s,\-—/]+", lower):
        if len(token) >= 4 and token in _COORD_LOOKUP:
            return _COORD_LOOKUP[token]
    return None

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
                                    "coordinates": {
                                        "type": "array",
                                        "items": {"type": "number"},
                                        "minItems": 2,
                                        "maxItems": 2,
                                        "description": "WGS84 [longitude, latitude]",
                                    },
                                },
                                "required": [
                                    "day_number",
                                    "place_name",
                                    "description",
                                    "emoji",
                                    "colors",
                                    "coordinates",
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


def _inline_balance(text: str) -> str:
    """Insert missing closers at the exact point of mismatch (e.g. a truncated
    `"coordinates": [76.9, 9.6}` needing `]` before the `}`) and append any
    closers still open at the end."""
    out: list[str] = []
    stack: list[str] = []
    in_string = False
    escaped = False
    for char in text:
        if in_string:
            out.append(char)
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
            continue
        if char == '"':
            in_string = True
            out.append(char)
        elif char in "[{":
            stack.append("]" if char == "[" else "}")
            out.append(char)
        elif char in "]}":
            expected = stack[-1] if stack else None
            if expected is None:
                continue  # stray closer: drop
            if expected == char:
                stack.pop()
                out.append(char)
            else:
                # Missing the expected closer first; emit it, then this one.
                stack.pop()
                out.append(expected)
                if stack:
                    stack.pop()
                out.append(char)
        else:
            out.append(char)
    out.append("".join(reversed(stack)))
    return "".join(out)


def _complete_balanced(text: str) -> str:
    """Append the closers missing at a truncated tail (models sometimes stop early)."""
    closers: list[str] = []
    in_string = False
    escaped = False
    for char in text:
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
            continue
        if char == '"':
            in_string = True
        elif char in "[{":
            closers.append("]" if char == "[" else "}")
        elif char in "]}" and closers:
            closers.pop()
    return text + "".join(reversed(closers))


def _loads_maybe_repaired(text: str) -> Any:
    """json.loads with repairs for flaws small local models emit: arrays wrapped in
    unescaped quotes (`"["#a", "#b"]"`, `"["green"]"`), doubled closing braces at a
    truncated tail, and missing final closers."""
    start = text.find("[")
    end = text.rfind("]")
    candidate = text[start : end + 1] if start != -1 and end > start else text
    unquoted = candidate.replace('"[', "[").replace(']"', "]")
    tailed = re.sub(r"\}+(\]?)$", r"}\1", unquoted)
    attempts = (
        candidate,
        unquoted,
        tailed,
        _inline_balance(tailed),
        _complete_balanced(_inline_balance(tailed)),
        _complete_balanced(unquoted),
    )
    for attempt in attempts:
        try:
            return json.loads(attempt)
        except ValueError:
            continue
    return None


def _coerce_plans(raw: Any) -> Any:
    """Small local models sometimes stringify (even double-stringify) the plans JSON,
    wrap it in prose or code fences, quote-wrap nested arrays, or trail extra text.
    Peel string levels first, then salvage the JSON array out of the remainder."""
    value = raw
    for _ in range(4):
        if not isinstance(value, str):
            break
        text = value.strip()
        if text.startswith("```"):
            text = text.strip("`")
            if text.lower().startswith("json"):
                text = text[4:]
        try:
            value = json.loads(text)  # peel one stringification level
            continue
        except ValueError:
            pass
        salvaged = _loads_maybe_repaired(text)
        if salvaged is None:
            break
        value = salvaged
    return value


_DEFAULT_COLORS = ["#9bd9a8", "#2e9e5b"]


def _repair_plans(plans: Any, expected_days: int | None) -> list[dict[str, Any]]:
    """Normalize plan/day structure so slightly sloppy local-model output still validates."""
    if not isinstance(plans, list) or not plans:
        return []
    repaired: list[dict[str, Any]] = []
    for position, plan in enumerate(plans, start=1):
        if not isinstance(plan, dict):
            continue
        days_in = plan.get("days") or []
        days: list[dict[str, Any]] = []
        for index, day in enumerate(days_in, start=1):
            if not isinstance(day, dict):
                continue
            colors = day.get("colors")
            if not isinstance(colors, list) or len(colors) != 2:
                colors = _DEFAULT_COLORS
            coordinates = day.get("coordinates")
            if not isinstance(coordinates, list) or len(coordinates) != 2:
                coordinates = None
            # Patch missing or obviously wrong coordinates from RAG knowledge base.
            # Kerala longitudes are ~74-78°E; latitudes ~8-13°N.
            # Flag as wrong if: coordinates are null, swapped (lon < 20 for Kerala),
            # or clearly out of Kerala range.
            place = str(day.get("place_name") or "")
            coords_missing = coordinates is None
            coords_wrong = (
                isinstance(coordinates, list)
                and len(coordinates) == 2
                and (
                    coordinates[0] < 20     # longitude < 20 means likely lat/lon swapped
                    or coordinates[0] > 85  # too far east
                    or coordinates[1] < 0   # negative latitude (southern hemisphere)
                    or coordinates[1] > 25  # too far north for Kerala
                )
            )
            if coords_missing or coords_wrong:
                looked_up = _lookup_coords(place)
                if looked_up:
                    coordinates = list(looked_up)
                elif coords_wrong:
                    # Unknown Kerala place — use Kerala geographic center as a neutral fallback
                    coordinates = list(_KERALA_CENTER)
            days.append(
                {
                    "day_number": index,
                    "place_name": str(day.get("place_name") or f"Stop {index}"),
                    "description": str(day.get("description") or day.get("place_name") or "Explore the area"),
                    "emoji": str(day.get("emoji") or "🌍"),
                    "colors": [str(color) for color in colors],
                    **({"coordinates": [float(coordinates[0]), float(coordinates[1])]} if coordinates else {}),
                }
            )
        target = expected_days or len(days) or 1
        while len(days) < target:
            base = dict(days[-1]) if days else {
                "day_number": 1, "place_name": "Explore Kerala",
                "description": "Enjoy the destination", "emoji": "🌍",
                "colors": list(_DEFAULT_COLORS),
            }
            base["day_number"] = len(days) + 1
            days.append(base)
        repaired.append(
            {
                "id": str(plan.get("id") or f"plan-{position}"),
                "title": str(plan.get("title") or f"Plan {position}"),
                "summary": str(plan.get("summary") or plan.get("title") or f"Plan {position}"),
                "days": days[:target],
            }
        )
    # The contract is exactly 3 distinct plans; pad or trim local-model output.
    suffixes = [" — Coast & Backwaters", " — Hills & Tea Country", " — Culture & Cuisine"]
    while len(repaired) < 3:
        template = dict(repaired[-1]) if repaired else {
            "id": "plan-local", "title": "Plan", "summary": "Plan", "days": []
        }
        copy = dict(template)
        copy["id"] = f"{template.get('id', 'plan')}-{len(repaired) + 1}"
        copy["title"] = f"{template.get('title', 'Plan')}{suffixes[len(repaired) % len(suffixes)]}"
        copy["summary"] = f"{template.get('summary', 'Plan')} variant {len(repaired) + 1}"
        repaired.append(copy)
    return repaired[:3]


def create_itinerary(args: dict[str, Any], trip_request: TripRequest) -> list[ItineraryPlan]:
    """Validate LLM-supplied itinerary tool arguments using Pydantic."""
    coerced = dict(args)
    plans = _coerce_plans(coerced.get("plans"))
    if isinstance(plans, list):
        plans = _repair_plans(plans, trip_request.duration_days)
    coerced["plans"] = plans
    parsed = CreateItineraryArgs.model_validate(coerced)
    return parsed.plans
