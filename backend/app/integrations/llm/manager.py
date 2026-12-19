"""Multi-provider LLM manager with retries, circuit breaker, recovery probe, and CloudWatch EMF logs."""

import json
import logging
import os
import time
from typing import Any

from app.integrations.llm.base import (
    FailureKind,
    LLMProvider,
    NormalizedLLMResponse,
    ProviderError,
)
from app.integrations.llm.bedrock_adapter import BedrockAdapter
from app.integrations.llm.huggingface_adapter import HuggingFaceAdapter

logger = logging.getLogger("tripmate.llm")


def _emit_metric(event: str, provider: str, latency_ms: float | None = None, **extra: Any) -> None:
    """Emit structured log in CloudWatch Embedded Metric Format (EMF)."""
    record: dict[str, Any] = {
        "event": event,
        "provider": provider,
        "_aws": {
            "Timestamp": int(time.time() * 1000),
            "CloudWatchMetrics": [
                {
                    "Namespace": "TripMate/LLM",
                    "Dimensions": [["provider"]],
                    "Metrics": [{"Name": event, "Unit": "Count"}],
                }
            ],
        },
        event: 1,
        **extra,
    }
    if latency_ms is not None:
        record["_aws"]["CloudWatchMetrics"][0]["Metrics"].append(
            {"Name": "latency_ms", "Unit": "Milliseconds"}
        )
        record["latency_ms"] = round(latency_ms, 2)
    logger.info(json.dumps(record))


class CircuitBreaker:
    """Lightweight circuit breaker for the primary LLM provider."""

    def __init__(self, failure_threshold: int = 2, cooldown_seconds: float = 60.0) -> None:
        self.failure_threshold = failure_threshold
        self.cooldown_seconds = cooldown_seconds
        self.failures = 0
        self.open_until: float = 0.0

    def is_open(self, now: float | None = None) -> bool:
        current = time.monotonic() if now is None else now
        return current < self.open_until

    def record_success(self) -> None:
        self.failures = 0
        self.open_until = 0.0

    def record_failure(self, immediate: bool = False, now: float | None = None) -> None:
        current = time.monotonic() if now is None else now
        self.failures += 1
        if immediate or self.failures >= self.failure_threshold:
            self.open_until = current + self.cooldown_seconds


class ProviderManager:
    """Selects Bedrock (primary) or Hugging Face (fallback) automatically."""

    def __init__(
        self,
        primary: LLMProvider | None = None,
        fallback: LLMProvider | None = None,
        bedrock_enabled: bool | None = None,
        max_retries: int = 1,
        breaker: CircuitBreaker | None = None,
    ) -> None:
        if bedrock_enabled is None:
            bedrock_enabled = os.getenv("BEDROCK_ENABLED", "true").lower() == "true"
        self.bedrock_enabled = bedrock_enabled
        self.primary = primary or BedrockAdapter(
            timeout_seconds=float(os.getenv("BEDROCK_TIMEOUT_SECONDS", "15"))
        )
        self.fallback = fallback or HuggingFaceAdapter(
            timeout_seconds=float(os.getenv("HF_TIMEOUT_SECONDS", "20"))
        )
        self.max_retries = max_retries
        self.breaker = breaker or CircuitBreaker()

    def _call_with_retries(
        self,
        provider: LLMProvider,
        messages: list[dict[str, Any]],
        system_prompt: str,
        tools: list[dict[str, Any]] | None,
    ) -> NormalizedLLMResponse:
        last_error: ProviderError | None = None
        for attempt in range(self.max_retries + 1):
            try:
                _emit_metric("provider_selection", provider.name, attempt=attempt)
                response = provider.generate(messages, system_prompt, tools)
                _emit_metric("provider_success", provider.name, latency_ms=response.latency_ms)
                return response
            except ProviderError as exc:
                last_error = exc
                _emit_metric("provider_failure", provider.name, kind=exc.kind.value)
                if not exc.is_failover_eligible or exc.kind == FailureKind.AUTH_OR_ACCESS:
                    raise
        assert last_error is not None
        raise last_error

    def generate(
        self,
        messages: list[dict[str, Any]],
        system_prompt: str,
        tools: list[dict[str, Any]] | None = None,
    ) -> NormalizedLLMResponse:
        # If Bedrock is disabled or circuit is open, check if cooldown passed for a probe.
        use_primary = self.bedrock_enabled
        if use_primary and self.breaker.is_open():
            use_primary = False
            _emit_metric("provider_circuit_open", self.primary.name)
        elif use_primary and self.breaker.open_until > 0.0:
            # Cooldown expired: probe primary before restoring it.
            if self.primary.probe():
                self.breaker.record_success()
                _emit_metric("provider_recovered", self.primary.name)
            else:
                self.breaker.record_failure(immediate=True)
                use_primary = False
                _emit_metric("provider_probe_failed", self.primary.name)

        if use_primary:
            try:
                response = self._call_with_retries(self.primary, messages, system_prompt, tools)
                self.breaker.record_success()
                return response
            except ProviderError as exc:
                if not exc.is_failover_eligible:
                    raise
                self.breaker.record_failure(immediate=(exc.kind == FailureKind.AUTH_OR_ACCESS))
                _emit_metric("provider_fallback", self.fallback.name, reason=exc.kind.value)

        return self._call_with_retries(self.fallback, messages, system_prompt, tools)
