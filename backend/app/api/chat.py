"""POST /api/chat endpoint wired to TripMateOrchestrator."""

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.agents.orchestrator import TripMateOrchestrator
from app.api.support import ai_unavailable_body, run_generation_bounded
from app.integrations.llm import ProviderError
from app.integrations.llm.policy import LocalGenerationPolicy
from app.schemas import ChatRequest, ChatResponse

router = APIRouter(prefix="/api/chat", tags=["chat"])


def get_orchestrator() -> TripMateOrchestrator:
    return TripMateOrchestrator()


@router.post("", response_model=ChatResponse)
def chat(
    payload: ChatRequest,
    orchestrator: TripMateOrchestrator = Depends(get_orchestrator),
):
    policy = LocalGenerationPolicy()
    try:
        return run_generation_bounded(
            lambda: orchestrator.handle_chat(payload.message, payload.trip_request),
            policy,
        )
    except ProviderError as exc:
        return JSONResponse(status_code=502, content=ai_unavailable_body(exc, policy))
