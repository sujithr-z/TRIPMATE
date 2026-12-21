"""FastAPI application entrypoint and AWS Lambda (Mangum) handler."""

import concurrent.futures
import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from mangum import Mangum


def _load_local_env() -> None:
    """Load backend/.env for local development without overriding existing env vars."""
    if os.getenv("AWS_LAMBDA_FUNCTION_NAME"):
        return
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if not env_path.is_file():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        os.environ.setdefault(key.strip(), val.strip().strip('"').strip("'"))


_load_local_env()

from app.api import bookings, chat, destinations, flights, hotels, itinerary, rag, scene_3d, trips

app = FastAPI(title="TripMate API", version="0.1.0")

allowed_origins = os.getenv("CORS_ALLOW_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in allowed_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    """Return status plus non-blocking provider availability (5-second budget total)."""
    from app.integrations.llm.ollama_adapter import OllamaAdapter
    from app.integrations.llm.policy import LocalGenerationPolicy

    policy = LocalGenerationPolicy()
    ollama_adapter = OllamaAdapter()

    bedrock_available: bool = False
    ollama_available: bool = False

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        f_bedrock = pool.submit(policy.bedrock_credentials_present)
        f_ollama = pool.submit(ollama_adapter.probe, 2.0)
        try:
            bedrock_available = f_bedrock.result(timeout=5)
        except Exception:
            bedrock_available = False
        try:
            ollama_available = f_ollama.result(timeout=5)
        except Exception:
            ollama_available = False

    return {
        "status": "ok",
        "providers": {
            "bedrock": bedrock_available,
            "ollama": ollama_available,
        },
    }


# Active P0 planner routers
app.include_router(chat.router)
app.include_router(itinerary.router)

# Local RAG routers (retrieval + ingestion)
app.include_router(rag.router)

# Domain API routers
app.include_router(trips.router)
app.include_router(destinations.router)
app.include_router(flights.router)
app.include_router(hotels.router)
app.include_router(bookings.router)

# 3D scene generation via ComfyUI + TripoSR (local GPU)
app.include_router(scene_3d.router)

# AWS Lambda handler
handler = Mangum(app)
