"""Unit & integration tests for Bedrock -> Hugging Face multi-provider failover."""

import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.agents.orchestrator import TripMateOrchestrator
from app.api import chat as chat_api
from app.api import itinerary as itinerary_api
from app.integrations.llm import (
    CircuitBreaker,
    FailureKind,
    HuggingFaceAdapter,
    LLMProvider,
    NormalizedLLMResponse,
    NormalizedToolCall,
    ProviderError,
    ProviderManager,
)
from app.main import app


def _sample_plans(days: int = 2) -> dict:
    return {
        "plans": [
            {
                "id": f"plan-{i}",
                "title": f"Plan {i}",
                "summary": f"Summary {i}",
                "days": [
                    {
                        "day_number": d,
                        "place_name": f"Spot {d}",
                        "description": f"Explore spot {d}",
                        "emoji": "🌴",
                        "colors": ["#9bd9a8", "#2e9e5b"],
                    }
                    for d in range(1, days + 1)
                ],
            }
            for i in range(1, 4)
        ]
    }


class StubProvider(LLMProvider):
    def __init__(
        self,
        name: str,
        response: NormalizedLLMResponse | None = None,
        error: ProviderError | None = None,
        probe_ok: bool = True,
    ) -> None:
        self.name = name
        self.response = response
        self.error = error
        self.probe_ok = probe_ok
        self.calls = 0
        self.probes = 0

    def generate(self, messages, system_prompt, tools=None) -> NormalizedLLMResponse:
        self.calls += 1
        if self.error is not None:
            raise self.error
        assert self.response is not None
        return self.response

    def probe(self) -> bool:
        self.probes += 1
        return self.probe_ok


def test_uses_bedrock_when_available():
    bedrock_resp = NormalizedLLMResponse(
        provider="bedrock",
        tool_calls=[NormalizedToolCall(name="create_itinerary", arguments=_sample_plans())],
    )
    primary = StubProvider("bedrock", response=bedrock_resp)
    fallback = StubProvider("huggingface", error=ProviderError("huggingface", FailureKind.SERVICE_ERROR, "unused"))
    manager = ProviderManager(primary=primary, fallback=fallback, max_retries=0)

    res = manager.generate([{"role": "user", "content": "hi"}], "sys")
    assert res.provider == "bedrock"
    assert primary.calls == 1
    assert fallback.calls == 0


@pytest.mark.parametrize(
    "kind",
    [FailureKind.TIMEOUT, FailureKind.THROTTLING, FailureKind.AUTH_OR_ACCESS, FailureKind.SERVICE_ERROR],
)
def test_failover_to_huggingface_on_bedrock_errors(kind: FailureKind):
    hf_resp = NormalizedLLMResponse(
        provider="huggingface",
        tool_calls=[NormalizedToolCall(name="create_itinerary", arguments=_sample_plans())],
    )
    primary = StubProvider("bedrock", error=ProviderError("bedrock", kind, "boom"))
    fallback = StubProvider("huggingface", response=hf_resp)
    manager = ProviderManager(primary=primary, fallback=fallback, max_retries=0)

    res = manager.generate([{"role": "user", "content": "hi"}], "sys")
    assert res.provider == "huggingface"
    assert fallback.calls == 1


def test_user_validation_error_does_not_failover():
    primary = StubProvider(
        "bedrock", error=ProviderError("bedrock", FailureKind.USER_VALIDATION, "bad input")
    )
    fallback = StubProvider("huggingface", response=NormalizedLLMResponse(provider="huggingface", text="ok"))
    manager = ProviderManager(primary=primary, fallback=fallback, max_retries=0)

    with pytest.raises(ProviderError) as exc_info:
        manager.generate([{"role": "user", "content": "hi"}], "sys")
    assert exc_info.value.kind == FailureKind.USER_VALIDATION
    assert fallback.calls == 0


def test_circuit_breaker_opens_and_recovers_on_probe():
    bedrock_resp = NormalizedLLMResponse(provider="bedrock", text="recovered")
    hf_resp = NormalizedLLMResponse(provider="huggingface", text="fallback")
    primary = StubProvider("bedrock", error=ProviderError("bedrock", FailureKind.AUTH_OR_ACCESS, "blocked"))
    fallback = StubProvider("huggingface", response=hf_resp)
    breaker = CircuitBreaker(failure_threshold=1, cooldown_seconds=0.0)
    manager = ProviderManager(primary=primary, fallback=fallback, max_retries=0, breaker=breaker)

    # First call fails on Bedrock and immediately opens circuit.
    assert manager.generate([{"role": "user", "content": "1"}], "sys").provider == "huggingface"
    assert primary.calls == 1

    # Simulate Bedrock recovering; cooldown already elapsed so probe runs and restores Bedrock.
    primary.error = None
    primary.response = bedrock_resp
    primary.probe_ok = True
    assert manager.generate([{"role": "user", "content": "2"}], "sys").provider == "bedrock"
    assert primary.probes == 1


def test_huggingface_adapter_normalizes_tool_call():
    def handler(request: httpx.Request) -> httpx.Response:
        assert str(request.url) == "https://router.huggingface.co/v1/chat/completions"
        assert request.headers["Authorization"] == "Bearer test-token"
        body = {
            "choices": [
                {
                    "message": {
                        "content": None,
                        "tool_calls": [
                            {
                                "id": "call_123",
                                "function": {
                                    "name": "create_itinerary",
                                    "arguments": json.dumps(_sample_plans(2)),
                                },
                            }
                        ],
                    }
                }
            ]
        }
        return httpx.Response(200, json=body)

    client = httpx.Client(transport=httpx.MockTransport(handler))
    adapter = HuggingFaceAdapter(token="test-token", model="Qwen/Qwen3-8B", http_client=client)
    res = adapter.generate([{"role": "user", "content": "plan"}], "sys")

    assert res.provider == "huggingface"
    assert len(res.tool_calls) == 1
    assert res.tool_calls[0].name == "create_itinerary"
    assert len(res.tool_calls[0].arguments["plans"]) == 3


def test_api_chat_and_itinerary_with_failover_and_total_failure():
    hf_resp = NormalizedLLMResponse(
        provider="huggingface",
        tool_calls=[NormalizedToolCall(name="create_itinerary", arguments=_sample_plans(2))],
    )
    orchestrator = TripMateOrchestrator(
        provider_manager=ProviderManager(
            primary=StubProvider(
                "bedrock", error=ProviderError("bedrock", FailureKind.AUTH_OR_ACCESS, "blocked")
            ),
            fallback=StubProvider("huggingface", response=hf_resp),
            max_retries=0,
        )
    )
    app.dependency_overrides[chat_api.get_orchestrator] = lambda: orchestrator
    app.dependency_overrides[itinerary_api.get_orchestrator] = lambda: orchestrator

    client = TestClient(app)
    try:
        # Needs info when incomplete
        r1 = client.post("/api/chat", json={"message": "Plan Goa", "trip_request": {"destination": "Goa"}})
        assert r1.status_code == 200
        assert r1.json()["status"] == "needs_info"

        # Succeeds via Hugging Face failover when complete
        complete = {
            "destination": "Kerala",
            "duration_days": 2,
            "budget": 20000,
            "currency": "INR",
            "travel_style": "friends",
        }
        r2 = client.post("/api/itinerary/generate", json=complete)
        assert r2.status_code == 200
        assert len(r2.json()["plans"]) == 3

        # Controlled 502 error when both providers fail
        failing_orch = TripMateOrchestrator(
            provider_manager=ProviderManager(
                primary=StubProvider("bedrock", error=ProviderError("bedrock", FailureKind.TIMEOUT, "t")),
                fallback=StubProvider("huggingface", error=ProviderError("huggingface", FailureKind.SERVICE_ERROR, "down")),
                max_retries=0,
            )
        )
        app.dependency_overrides[itinerary_api.get_orchestrator] = lambda: failing_orch
        r3 = client.post("/api/itinerary/generate", json=complete)
        assert r3.status_code == 502
        assert r3.json()["code"] == "AI_UNAVAILABLE"
    finally:
        app.dependency_overrides.clear()
