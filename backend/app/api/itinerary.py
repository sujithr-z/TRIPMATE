"""POST /api/itinerary/generate endpoint."""

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.agents.orchestrator import TripMateOrchestrator, compute_missing_fields
from app.api.support import ai_unavailable_body, run_generation_bounded
from app.integrations.llm import ProviderError
from app.integrations.llm.policy import LocalGenerationPolicy
from app.schemas import ChatResponse, TripRequest

router = APIRouter(prefix="/api/itinerary", tags=["itinerary"])


def get_orchestrator() -> TripMateOrchestrator:
    return TripMateOrchestrator()


@router.post("/generate", response_model=ChatResponse)
def generate_itinerary(
    trip_request: TripRequest,
    orchestrator: TripMateOrchestrator = Depends(get_orchestrator),
):
    missing = compute_missing_fields(trip_request)
    if missing:
        return JSONResponse(
            status_code=400,
            content={
                "status": "error",
                "code": "INVALID_REQUEST",
                "message": f"Missing required trip details: {', '.join(missing)}",
            },
        )
    policy = LocalGenerationPolicy()
    try:
        plans = run_generation_bounded(
            lambda: orchestrator.generate_plans(trip_request),
            policy,
        )
    except ProviderError as exc:
        return JSONResponse(status_code=502, content=ai_unavailable_body(exc, policy))

    return ChatResponse(
        status="ready",
        missing_fields=[],
        follow_up_question=None,
        trip_request=trip_request,
        plans=plans,
        message=None,
    )
