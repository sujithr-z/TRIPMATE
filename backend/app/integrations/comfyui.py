"""
ComfyUI integration for TripMate 3D scene generation.

Flow:
  1. Frontend sends map snapshot (base64 PNG) + place metadata
  2. This client uploads the image to ComfyUI's /upload/image endpoint
  3. Queues the TripoSR workflow via POST /prompt
  4. Polls /history/{prompt_id} until complete
  5. Downloads the output GLB and returns its path

ComfyUI must be running locally at COMFYUI_BASE_URL (default: http://127.0.0.1:8188).
If ComfyUI is not reachable, all methods raise ComfyUIUnavailableError so the
caller can fall back to the procedural Three.js scene.
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import os
import time
import uuid
from pathlib import Path
from typing import Any

import httpx

logger = logging.getLogger("tripmate.comfyui")

COMFYUI_BASE_URL = os.getenv("COMFYUI_BASE_URL", "http://127.0.0.1:8188")
COMFYUI_TIMEOUT = float(os.getenv("COMFYUI_TIMEOUT_SECONDS", "120"))
# Output directory where ComfyUI saves generated files
COMFYUI_OUTPUT_DIR = Path(os.getenv("COMFYUI_OUTPUT_DIR", r"C:\Users\SUJITH\ComfyUI\output"))


class ComfyUIUnavailableError(RuntimeError):
    """Raised when ComfyUI is not reachable or returns an error."""


class ComfyUIClient:
    """Lightweight async client for ComfyUI's HTTP API."""

    def __init__(self, base_url: str = COMFYUI_BASE_URL) -> None:
        self.base_url = base_url.rstrip("/")

    async def is_available(self) -> bool:
        """Quick health check — returns False if ComfyUI is not running."""
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                r = await client.get(f"{self.base_url}/system_stats")
                return r.status_code == 200
        except Exception:
            return False

    async def upload_image(self, image_base64: str, filename: str) -> str:
        """Upload a base64-encoded PNG to ComfyUI's input folder.

        Returns the filename ComfyUI assigned (may differ if name already exists).
        """
        image_bytes = base64.b64decode(image_base64.split(",")[-1])  # strip data: prefix
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.post(
                    f"{self.base_url}/upload/image",
                    files={"image": (filename, image_bytes, "image/png")},
                    data={"type": "input", "overwrite": "true"},
                )
                response.raise_for_status()
                data = response.json()
                return data["name"]
        except httpx.HTTPError as e:
            raise ComfyUIUnavailableError(f"ComfyUI upload failed: {e}") from e

    async def queue_triposr_workflow(
        self,
        input_image_name: str,
        output_prefix: str,
        geometry_resolution: int = 128,
    ) -> str:
        """Queue the TripoSR image→3D workflow and return the prompt_id."""
        client_id = str(uuid.uuid4())
        workflow = _build_triposr_workflow(
            input_image_name=input_image_name,
            output_prefix=output_prefix,
            geometry_resolution=geometry_resolution,
            client_id=client_id,
        )
        payload = {"prompt": workflow, "client_id": client_id}
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                r = await client.post(f"{self.base_url}/prompt", json=payload)
                r.raise_for_status()
                data = r.json()
                prompt_id: str = data["prompt_id"]
                logger.info("[comfyui] queued workflow prompt_id=%s", prompt_id)
                return prompt_id
        except httpx.HTTPError as e:
            raise ComfyUIUnavailableError(f"ComfyUI queue failed: {e}") from e

    async def wait_for_completion(
        self,
        prompt_id: str,
        poll_interval: float = 2.0,
        timeout: float = COMFYUI_TIMEOUT,
    ) -> dict[str, Any]:
        """Poll /history/{prompt_id} until the job is done or timeout.

        Returns the history entry containing outputs.
        """
        deadline = time.monotonic() + timeout
        async with httpx.AsyncClient(timeout=10.0) as client:
            while time.monotonic() < deadline:
                try:
                    r = await client.get(f"{self.base_url}/history/{prompt_id}")
                    r.raise_for_status()
                    history = r.json()
                    if prompt_id in history:
                        entry = history[prompt_id]
                        status = entry.get("status", {})
                        if status.get("completed"):
                            logger.info("[comfyui] prompt_id=%s complete", prompt_id)
                            return entry
                        if status.get("status_str") == "error":
                            msgs = status.get("messages", [])
                            raise ComfyUIUnavailableError(
                                f"ComfyUI workflow error: {msgs}"
                            )
                except httpx.HTTPError as e:
                    logger.warning("[comfyui] poll error: %s", e)
                await asyncio.sleep(poll_interval)
        raise ComfyUIUnavailableError(
            f"ComfyUI workflow timed out after {timeout}s (prompt_id={prompt_id})"
        )

    def find_glb_output(self, history_entry: dict[str, Any], prefix: str) -> Path | None:
        """Extract the GLB file path from the history output dict."""
        outputs = history_entry.get("outputs", {})
        for _node_id, node_output in outputs.items():
            for file_info in node_output.get("files", []):
                filename: str = file_info.get("filename", "")
                if filename.startswith(prefix) and filename.endswith(".glb"):
                    return COMFYUI_OUTPUT_DIR / filename
            # Some nodes use 'mesh' key instead of 'files'
            for mesh_info in node_output.get("mesh", []):
                filename = mesh_info.get("filename", "")
                if filename.endswith(".glb"):
                    return COMFYUI_OUTPUT_DIR / filename
        return None


def _build_triposr_workflow(
    input_image_name: str,
    output_prefix: str,
    geometry_resolution: int,
    client_id: str,
) -> dict[str, Any]:
    """Build the ComfyUI API-format workflow JSON for TripoSR.

    Tuned for 4 GB VRAM (RTX 2050):
    - geometry_resolution=128 keeps peak VRAM under 3.8 GB
    - chunk_size=8192 for memory-safe point sampling
    """
    return {
        "1": {
            "inputs": {"image": input_image_name, "upload": "image"},
            "class_type": "LoadImage",
            "meta": {"title": "Load Map Snapshot"},
        },
        "2": {
            "inputs": {
                "model_path": "triposr/model.ckpt",
                "chunk_size": 8192,
            },
            "class_type": "TripoSRModelLoader",
            "meta": {"title": "Load TripoSR (4GB VRAM mode)"},
        },
        "3": {
            "inputs": {
                "model": ["2", 0],
                "reference_image": ["1", 0],
                "geometry_resolution": geometry_resolution,
                "threshold": 25.0,
                "render_frames": 1,
            },
            "class_type": "TripoSRSampler",
            "meta": {"title": "TripoSR Image→3D"},
        },
        "4": {
            "inputs": {
                "mesh": ["3", 0],
                "filename_prefix": output_prefix,
                "format": "glb",
            },
            "class_type": "MeshExporter",
            "meta": {"title": "Export GLB"},
        },
    }
