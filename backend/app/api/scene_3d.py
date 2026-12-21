"""POST /api/3d/generate — generate a 3D GLB from a map snapshot via ComfyUI + TripoSR.

If ComfyUI is not running, returns { status: "unavailable" } so the frontend
falls back to the procedural Three.js scene.

Request body:
  {
    "place_name":      "Varkala Cliff Beach",
    "snapshot_base64": "data:image/png;base64,iVBORw0...",
    "lat":             8.7379,
    "lng":             76.7163
  }

Response (success):
  {
    "status":    "ready",
    "glb_url":   "http://127.0.0.1:8000/api/3d/assets/tripmate_varkala_123.glb",
    "place_name": "Varkala Cliff Beach",
    "elapsed_s": 22.4
  }

Response (unavailable / fallback):
  { "status": "unavailable", "reason": "ComfyUI not reachable" }

Response (error):
  { "status": "error", "reason": "..." }
"""

from __future__ import annotations

import logging
import re
import time
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from app.integrations.comfyui import ComfyUIClient, ComfyUIUnavailableError

logger = logging.getLogger("tripmate.scene_3d")
router = APIRouter(prefix="/api/3d", tags=["3d"])

_client = ComfyUIClient()

# Cache: place_id → GLB path (in-process, survives as long as the server runs)
_glb_cache: dict[str, Path] = {}


class GenerateRequest(BaseModel):
    place_name: str = Field(min_length=1, max_length=120)
    snapshot_base64: str = Field(min_length=100)  # data:image/png;base64,...
    lat: float
    lng: float
    # 128 = fast/low-VRAM, 256 = higher quality (needs ~4 GB), 512 = max quality (OOM risk)
    geometry_resolution: int = Field(default=128, ge=64, le=256)


def _place_id(name: str, lat: float, lng: float) -> str:
    """Stable slug for a place."""
    slug = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")[:40]
    return f"{slug}_{round(lat*100)}_{round(lng*100)}"


@router.post("/generate")
async def generate_scene(payload: GenerateRequest) -> JSONResponse:
    """Queue a TripoSR job and wait for it to finish (synchronous, up to 120 s)."""
    start = time.perf_counter()

    # 1 — fast availability check
    if not await _client.is_available():
        logger.info("[3d] ComfyUI not reachable — returning unavailable")
        return JSONResponse(
            status_code=503,
            content={"status": "unavailable", "reason": "ComfyUI not reachable"},
        )

    place_id = _place_id(payload.place_name, payload.lat, payload.lng)

    # 2 — return cached GLB if already generated
    if place_id in _glb_cache and _glb_cache[place_id].exists():
        elapsed = round(time.perf_counter() - start, 2)
        return JSONResponse(content={
            "status": "ready",
            "glb_url": f"/api/3d/assets/{_glb_cache[place_id].name}",
            "place_name": payload.place_name,
            "elapsed_s": elapsed,
            "cached": True,
        })

    try:
        # 3 — upload snapshot to ComfyUI
        image_filename = f"tripmate_{place_id}.png"
        uploaded_name = await _client.upload_image(
            payload.snapshot_base64, image_filename
        )
        logger.info("[3d] uploaded image as %s", uploaded_name)

        # 4 — queue workflow
        output_prefix = f"tripmate_{place_id}"
        prompt_id = await _client.queue_triposr_workflow(
            input_image_name=uploaded_name,
            output_prefix=output_prefix,
            geometry_resolution=payload.geometry_resolution,
        )

        # 5 — wait for completion
        history = await _client.wait_for_completion(prompt_id)

        # 6 — find the output GLB
        glb_path = _client.find_glb_output(history, output_prefix)
        if not glb_path or not glb_path.exists():
            return JSONResponse(
                status_code=500,
                content={"status": "error", "reason": "GLB output not found"},
            )

        _glb_cache[place_id] = glb_path
        elapsed = round(time.perf_counter() - start, 2)
        logger.info("[3d] generated %s in %.1fs", glb_path.name, elapsed)

        return JSONResponse(content={
            "status": "ready",
            "glb_url": f"/api/3d/assets/{glb_path.name}",
            "place_name": payload.place_name,
            "elapsed_s": elapsed,
            "cached": False,
        })

    except ComfyUIUnavailableError as e:
        logger.warning("[3d] ComfyUI error: %s", e)
        return JSONResponse(
            status_code=503,
            content={"status": "unavailable", "reason": str(e)},
        )
    except Exception as e:
        logger.exception("[3d] unexpected error")
        return JSONResponse(
            status_code=500,
            content={"status": "error", "reason": str(e)},
        )


@router.get("/assets/{filename}")
async def serve_glb(filename: str) -> FileResponse:
    """Serve a generated GLB file directly from the ComfyUI output directory."""
    from app.integrations.comfyui import COMFYUI_OUTPUT_DIR

    if not filename.endswith(".glb") or "/" in filename or ".." in filename:
        return JSONResponse(status_code=400, content={"error": "Invalid filename"})

    path = COMFYUI_OUTPUT_DIR / filename
    if not path.exists():
        return JSONResponse(status_code=404, content={"error": "Not found"})

    return FileResponse(
        path=str(path),
        media_type="model/gltf-binary",
        headers={"Cache-Control": "public, max-age=86400"},
    )


@router.get("/status")
async def comfyui_status() -> JSONResponse:
    """Check if ComfyUI is running and return system info."""
    available = await _client.is_available()
    return JSONResponse(content={
        "comfyui_available": available,
        "comfyui_url": _client.base_url,
        "cached_scenes": len(_glb_cache),
    })
