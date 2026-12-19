"""POST /api/chat endpoint wired to TripMateOrchestrator."""

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.agents.orchestrator import TripMateOrchestrator
from app.integrations.llm import ProviderError
from app.schemas import ChatRequest, ChatResponse

router = APIRouter(prefix="/api/chat", tags=["chat"])


def get_orchestrator() -> TripMateOrchestrator:
    return TripMateOrchestrator()


@router.post("", response_model=ChatResponse)
def chat(
    payload: ChatRequest,
    orchestrator: TripMateOrchestrator = Depends(get_orchestrator),
):
    try:
        return orchestrator.handle_chat(payload.message, payload.trip_request)
    except ProviderError:
        return JSONResponse(
            status_code=502,
            content={
                "status": "error",
                "code": "AI_UNAVAILABLE",
                "message": "Oops, my travel compass got stuck! Want to give it another try?",
            },
        )
