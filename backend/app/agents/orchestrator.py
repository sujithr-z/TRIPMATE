"""Single custom Python orchestrator agent backed by ProviderManager (Bedrock -> Ollama) with grounded RAG context."""

from datetime import date
import re
from typing import Any

from pydantic import ValidationError

from app.agents.tools import (
    calculate_route,
    create_itinerary,
    get_3d_destination,
    get_weather,
    initiate_booking,
    search_destinations,
    search_flights,
    search_hotels,
)
from app.integrations.llm import FailureKind, ProviderError, ProviderManager
from app.rag import RagRetriever, get_default_retriever
from app.schemas import ChatResponse, ItineraryPlan, TripRequest

SYSTEM_PROMPT = (
    "You are Hero, TripMate's friendly AI travel planning companion. "
    "Given a complete TripRequest (destination, duration_days, budget, currency, travel_style), "
    "call the create_itinerary tool with exactly 3 distinct day-by-day plans tailored to the "
    "destination and budget. Ground every place name, landmark, and cost claim in the verified "
    "knowledge context when it is provided, and never contradict it. Keep each day "
    "description under 25 words. "
    "Never invent booking confirmations."
)

TOOL_REGISTRY = {
    "create_itinerary": create_itinerary.create_itinerary,
    "search_destinations": search_destinations.search_destinations,
    "get_weather": get_weather.get_weather,
    "search_flights": search_flights.search_flights,
    "search_hotels": search_hotels.search_hotels,
    "calculate_route": calculate_route.calculate_route,
    "get_3d_destination": get_3d_destination.get_3d_destination,
    "initiate_booking": initiate_booking.initiate_booking,
}


MAX_TRIP_DAYS = 14  # matches TripRequest.duration_days le=14 constraint


def compute_missing_fields(trip: TripRequest) -> list[str]:
    missing: list[str] = []
    if not trip.destination:
        missing.append("destination")
    has_dates = bool(trip.duration_days) or (bool(trip.start_date) and bool(trip.end_date))
    if not has_dates:
        missing.extend(["start_date", "end_date"])
    if trip.budget is None:
        missing.append("budget")
    if trip.travel_style is None:
        missing.append("travel_style")
    return missing


def _duration_exceeds_cap(trip: TripRequest) -> int | None:
    """Return the requested day count if it exceeds MAX_TRIP_DAYS, otherwise None."""
    if trip.duration_days is not None and trip.duration_days > MAX_TRIP_DAYS:
        return trip.duration_days
    if trip.start_date and trip.end_date:
        from datetime import date as _date
        try:
            days = (_date.fromisoformat(trip.end_date) - _date.fromisoformat(trip.start_date)).days + 1
            if days > MAX_TRIP_DAYS:
                return days
        except ValueError:
            pass
    return None


def _build_follow_up(trip: TripRequest, missing: list[str]) -> str:
    if "destination" in missing:
        return "Where would you love to travel next?"
    if "start_date" in missing or "end_date" in missing:
        return f"{trip.destination} sounds amazing! When are you planning to go?"
    if "budget" in missing or "travel_style" in missing:
        return "Two quick things: what's your budget, and who's coming along?"
    return "Could you share a few more details about your trip?"


def _normalize_duration(trip: TripRequest) -> TripRequest:
    if trip.duration_days is None and trip.start_date and trip.end_date:
        start = date.fromisoformat(trip.start_date)
        end = date.fromisoformat(trip.end_date)
        days = (end - start).days + 1
        return trip.model_copy(update={"duration_days": days})
    return trip


def extract_trip_fields(message: str, existing: TripRequest) -> TripRequest:
    """Lightweight deterministic extraction so chat messages fill missing TripRequest fields."""
    text = message.strip()
    lower = text.lower()
    updates: dict[str, Any] = {}

    if not existing.destination:
        dest_patterns = [
            r"\b(?:to|in|for|[Vv]isit(?:ing)?)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)\b",
            r"\b(?:trip|travel|plan|holiday|vacation)\s+(?:to|for|in)\s+([a-zA-Z]+(?:\s+[a-zA-Z]+)?)\b",
        ]
        stop_words = {
            "a", "the", "my", "me", "with", "from", "on", "at", "by", "next", "this",
            "and", "or", "under", "around", "about", "starting", "leaving", "going",
            "january", "february", "march", "april", "may", "june", "july", "august",
            "september", "october", "november", "december", "friends", "family",
            "couple", "alone", "solo", "days", "day", "budget",
        }
        for pat in dest_patterns:
            m = re.search(pat, text, flags=re.IGNORECASE if pat.startswith(r"\b(?:trip") else 0)
            if m:
                candidate = m.group(1).strip()
                parts = [p for p in candidate.split() if p.lower() not in stop_words]
                if parts:
                    updates["destination"] = " ".join(p.capitalize() for p in parts[:2])
                    break

    if existing.duration_days is None and not (existing.start_date and existing.end_date):
        m_days = re.search(r"\b(\d{1,2})\s*(?:-\s*)?days?\b", lower)
        if m_days:
            days = int(m_days.group(1))
            if 1 <= days <= 14:
                updates["duration_days"] = days

    if existing.budget is None:
        m_budget = re.search(
            r"(?:budget\s*(?:is|of|:)?\s*|₹|rs\.?\s*|inr\s*)([\d,]+(?:\.\d+)?)\s*(k)?\b",
            lower,
        )
        if not m_budget:
            m_budget = re.search(r"\b([\d,]+(?:\.\d+)?)\s*(k)?\s*(?:rupees|rs|inr)\b", lower)
        if m_budget:
            val = float(m_budget.group(1).replace(",", ""))
            if m_budget.group(2) == "k":
                val *= 1000
            if val > 0:
                updates["budget"] = val

    if existing.travel_style is None:
        if any(w in lower for w in ("with friends", "friends", "buddies", "group")):
            updates["travel_style"] = "friends"
        elif any(w in lower for w in ("couple", "partner", "honeymoon", "wife", "husband", "girlfriend", "boyfriend")):
            updates["travel_style"] = "couple"
        elif any(w in lower for w in ("family", "kids", "parents", "children")):
            updates["travel_style"] = "family"
        elif any(w in lower for w in ("alone", "solo", "myself")):
            updates["travel_style"] = "alone"

    if updates:
        return existing.model_copy(update=updates)
    return existing


class TripMateOrchestrator:
    """Shared orchestrator used by both Bedrock and Ollama providers, grounded in local RAG."""

    def __init__(
        self,
        provider_manager: ProviderManager | None = None,
        retriever: RagRetriever | None = None,
    ) -> None:
        self.provider_manager = provider_manager or ProviderManager()
        self.retriever = retriever if retriever is not None else get_default_retriever()

    def _rag_context(self, query: str) -> str:
        """Build a compact verified-knowledge block for the system prompt."""
        try:
            chunks = self.retriever.retrieve(query)
        except Exception:
            return ""
        if not chunks:
            return ""
        lines = [
            "Verified destination knowledge (use these facts; do not contradict them):"
        ]
        for chunk in chunks:
            doc = chunk.document
            coords = doc.metadata.get("coordinates")
            coord_note = (
                f" (WGS84 lon/lat: {coords[0]}, {coords[1]})" if coords else ""
            )
            # Keep injected context compact so small local models stay inside their
            # context window after adding the tool schema and generated plans JSON.
            text = doc.text[:600].rsplit(". ", 1)[0] + "."
            lines.append(f"- [{doc.title}] {text}{coord_note}")
        return "\n".join(lines)

    def generate_plans(self, trip_request: TripRequest) -> list[ItineraryPlan]:
        trip = _normalize_duration(trip_request)
        messages: list[dict[str, Any]] = [
            {
                "role": "user",
                "content": (
                    f"Create 3 distinct {trip.duration_days}-day itinerary plans for "
                    f"{trip.destination}, budget {trip.budget} {trip.currency}, "
                    f"travelling as {trip.travel_style}."
                ),
            }
        ]
        system_prompt = SYSTEM_PROMPT
        rag_context = self._rag_context(
            f"{trip.destination} {trip.duration_days} day itinerary "
            f"{trip.travel_style} travel budget {trip.budget}"
        )
        if rag_context:
            system_prompt = f"{system_prompt}\n\n{rag_context}"

        # Small local models occasionally answer in prose, stringify the plans JSON,
        # or return mismatched day counts; retry once with a reinforced instruction.
        attempts = [
            system_prompt,
            (
                f"{system_prompt}\n\nIMPORTANT: respond ONLY by calling the "
                "create_itinerary tool with the complete plans JSON. The 'plans' "
                "argument must be a JSON array (not a string) of exactly 3 plans, "
                "each with exactly "
                f"{trip.duration_days} day entries. Do not write prose."
            ),
        ]
        response = None
        itinerary_call = None
        last_payload_error: Exception | None = None
        for prompt in attempts:
            response = self.provider_manager.generate(
                messages=messages,
                system_prompt=prompt,
                tools=[create_itinerary.TOOL_SPEC],
            )
            itinerary_call = next(
                (tc for tc in response.tool_calls if tc.name == "create_itinerary"),
                None,
            )
            if itinerary_call is None:
                continue
            try:
                return create_itinerary.create_itinerary(itinerary_call.arguments, trip)
            except (ValidationError, ValueError) as exc:
                last_payload_error = exc
                continue

        if itinerary_call is None:
            raise ProviderError(
                response.provider if response else self.provider_manager.fallback.name,
                FailureKind.INVALID_RESPONSE,
                "Model did not return a create_itinerary tool call",
            )
        raise ProviderError(
            response.provider if response else self.provider_manager.fallback.name,
            FailureKind.INVALID_RESPONSE,
            f"Invalid itinerary payload: {last_payload_error}",
        ) from last_payload_error

    def handle_chat(
        self,
        message: str,
        trip_request: TripRequest,
        history: list[dict[str, Any]] | None = None,
    ) -> ChatResponse:
        del history  # Reserved for multi-turn conversation memory
        trip = _normalize_duration(extract_trip_fields(message, trip_request))
        missing = compute_missing_fields(trip)
        if missing:
            return ChatResponse(
                status="needs_info",
                missing_fields=missing,
                follow_up_question=_build_follow_up(trip, missing),
                trip_request=trip,
                plans=None,
                message=None,
            )
        # Soft-cap: if the requested duration exceeds 14 days, ask the user to
        # shorten rather than silently failing Pydantic validation downstream.
        over = _duration_exceeds_cap(trip)
        if over is not None:
            capped = trip.model_copy(update={"duration_days": None, "start_date": None, "end_date": None})
            return ChatResponse(
                status="needs_info",
                missing_fields=["duration_days"],
                follow_up_question=(
                    f"I can plan trips of up to {MAX_TRIP_DAYS} days, but you asked for {over}. "
                    f"Would you like me to plan {MAX_TRIP_DAYS} days instead, "
                    "or choose a shorter duration?"
                ),
                trip_request=capped,
                plans=None,
                message=None,
            )

        plans = self.generate_plans(trip)
        return ChatResponse(
            status="ready",
            missing_fields=[],
            follow_up_question=None,
            trip_request=trip,
            plans=plans,
            message=None,
        )
