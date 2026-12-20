"""Shared request-boundary helpers: AI_UNAVAILABLE response builder and bounded-wait wrapper."""

import concurrent.futures
import logging
from collections.abc import Callable
from typing import Any, TypeVar

from app.integrations.llm.base import FailureKind, ProviderError
from app.integrations.llm.policy import LocalGenerationPolicy

logger = logging.getLogger("tripmate.api")

T = TypeVar("T")


def ai_unavailable_body(exc: ProviderError | str, policy: LocalGenerationPolicy | None = None) -> dict[str, Any]:
    """Build the HTTP 502 AI_UNAVAILABLE JSON body."""
    if policy is None:
        policy = LocalGenerationPolicy()
    if isinstance(exc, ProviderError):
        reason = f"{exc.provider}:{exc.kind.value}"
    else:
        reason = str(exc)
    return {
        "status": "error",
        "code": "AI_UNAVAILABLE",
        "message": "Oops, my travel compass got stuck! Want to give it another try?",
        "reason": reason,
        "hint": policy.local_setup_hint(),
    }


def run_generation_bounded(
    fn: Callable[[], T],
    policy: LocalGenerationPolicy | None = None,
) -> T:
    """Run fn() inline when Bedrock credentials are present (adapters bound the wait
    themselves), or in a worker thread with a wall-clock deadline when only the local
    Ollama path is available.

    Raises ProviderError("local_generation", TIMEOUT) on deadline expiry.
    """
    if policy is None:
        policy = LocalGenerationPolicy()

    if policy.bedrock_credentials_present():
        # Bedrock + Ollama per-request timeouts already bound this path.
        return fn()

    deadline = policy.deadline_seconds
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
        future = pool.submit(fn)
        try:
            return future.result(timeout=deadline)
        except concurrent.futures.TimeoutError:
            future.cancel()
            raise ProviderError(
                "local_generation",
                FailureKind.TIMEOUT,
                f"Generation did not complete within {deadline:.0f}s deadline. "
                "Consider using a faster model (set OLLAMA_FALLBACK_MODEL=llama3.2:1b).",
            )
