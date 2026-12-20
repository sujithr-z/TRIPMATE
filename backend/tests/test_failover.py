"""Unit & integration tests for Bedrock -> Ollama multi-provider failover."""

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
    LLMProvider,
    NormalizedLLMResponse,
    NormalizedToolCall,
    OllamaAdapter,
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
                        "coordinates": [76.2673, 9.9312],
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
        self.prompts: list[str] = []

    def generate(self, messages, system_prompt, tools=None) -> NormalizedLLMResponse:
        self.calls += 1
        self.prompts.append(system_prompt)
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
    fallback = StubProvider("ollama", error=ProviderError("ollama", FailureKind.SERVICE_ERROR, "unused"))
    manager = ProviderManager(primary=primary, fallback=fallback, max_retries=0)

    res = manager.generate([{"role": "user", "content": "hi"}], "sys")
    assert res.provider == "bedrock"
    assert primary.calls == 1
    assert fallback.calls == 0


@pytest.mark.parametrize(
    "kind",
    [FailureKind.TIMEOUT, FailureKind.THROTTLING, FailureKind.AUTH_OR_ACCESS, FailureKind.SERVICE_ERROR],
)
def test_failover_to_ollama_on_bedrock_errors(kind: FailureKind):
    ollama_resp = NormalizedLLMResponse(
        provider="ollama",
        tool_calls=[NormalizedToolCall(name="create_itinerary", arguments=_sample_plans())],
    )
    primary = StubProvider("bedrock", error=ProviderError("bedrock", kind, "boom"))
    fallback = StubProvider("ollama", response=ollama_resp)
    manager = ProviderManager(primary=primary, fallback=fallback, max_retries=0)

    res = manager.generate([{"role": "user", "content": "hi"}], "sys")
    assert res.provider == "ollama"
    assert fallback.calls == 1


def test_user_validation_error_does_not_failover():
    primary = StubProvider(
        "bedrock", error=ProviderError("bedrock", FailureKind.USER_VALIDATION, "bad input")
    )
    fallback = StubProvider("ollama", response=NormalizedLLMResponse(provider="ollama", text="ok"))
    manager = ProviderManager(primary=primary, fallback=fallback, max_retries=0)

    with pytest.raises(ProviderError) as exc_info:
        manager.generate([{"role": "user", "content": "hi"}], "sys")
    assert exc_info.value.kind == FailureKind.USER_VALIDATION
    assert fallback.calls == 0


def test_circuit_breaker_opens_and_recovers_on_probe():
    bedrock_resp = NormalizedLLMResponse(provider="bedrock", text="recovered")
    ollama_resp = NormalizedLLMResponse(provider="ollama", text="fallback")
    primary = StubProvider("bedrock", error=ProviderError("bedrock", FailureKind.AUTH_OR_ACCESS, "blocked"))
    fallback = StubProvider("ollama", response=ollama_resp)
    breaker = CircuitBreaker(failure_threshold=1, cooldown_seconds=0.0)
    manager = ProviderManager(primary=primary, fallback=fallback, max_retries=0, breaker=breaker)

    # First call fails on Bedrock and immediately opens circuit.
    assert manager.generate([{"role": "user", "content": "1"}], "sys").provider == "ollama"
    assert primary.calls == 1

    # Simulate Bedrock recovering; cooldown already elapsed so probe runs and restores Bedrock.
    primary.error = None
    primary.response = bedrock_resp
    primary.probe_ok = True
    assert manager.generate([{"role": "user", "content": "2"}], "sys").provider == "bedrock"
    assert primary.probes == 1


def test_default_fallback_is_local_ollama():
    primary = StubProvider("bedrock", response=NormalizedLLMResponse(provider="bedrock", text="ok"))
    manager = ProviderManager(primary=primary, max_retries=0)
    assert manager.fallback.name == "ollama"
    assert isinstance(manager.fallback, OllamaAdapter)
    assert manager.fallback.base_url == "http://127.0.0.1:11434/v1"
    # Model defaults to OLLAMA_MODEL env var or the code default "llama3.2:3b"
    import os
    expected_model = os.getenv("OLLAMA_MODEL", "llama3.2:3b")
    assert manager.fallback.model == expected_model


def test_ollama_adapter_normalizes_tool_call():
    """In JSON mode (default), the adapter strips the tool schema and salvages
    the JSON array from prose content, synthesizing a tool call."""
    import os
    # JSON mode is on by default; adapter sends no tools to Ollama and parses prose.
    def handler(request: httpx.Request) -> httpx.Response:
        assert str(request.url) == "http://127.0.0.1:11434/api/chat"  # native route in json mode
        body = json.loads(request.content.decode())
        assert body["model"] == "llama3.2:3b"
        assert "tools" not in body  # tool schema stripped in json mode
        # Simulate model returning the plans array as prose JSON
        return httpx.Response(
            200,
            json={
                "message": {
                    "content": json.dumps(_sample_plans(2)["plans"]),
                    "tool_calls": [],
                }
            },
        )

    client = httpx.Client(transport=httpx.MockTransport(handler))
    adapter = OllamaAdapter(model="llama3.2:3b", http_client=client)
    # Generate WITHOUT tools → plain chat via native route
    res = adapter.generate([{"role": "user", "content": "plan"}], "sys")

    assert res.provider == "ollama"
    assert res.text is not None  # prose response


def test_ollama_adapter_normalizes_tool_call_with_explicit_tools():
    """When OLLAMA_JSON_MODE=false, the adapter sends the tool schema and parses
    the resulting tool call normally via the OpenAI-compatible route."""
    def handler(request: httpx.Request) -> httpx.Response:
        # JSON mode off → native route first with tools
        body = json.loads(request.content.decode())
        assert body["model"] == "llama3.2:3b"
        url = str(request.url)
        if url.endswith("/api/chat"):
            return httpx.Response(
                200,
                json={
                    "message": {
                        "content": None,
                        "tool_calls": [
                            {
                                "function": {
                                    "name": "create_itinerary",
                                    "arguments": _sample_plans(2),
                                }
                            }
                        ],
                    }
                },
            )
        # OpenAI fallback
        return httpx.Response(
            200,
            json={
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
            },
        )

    import os
    old = os.environ.get("OLLAMA_JSON_MODE")
    os.environ["OLLAMA_JSON_MODE"] = "false"
    try:
        client = httpx.Client(transport=httpx.MockTransport(handler))
        adapter = OllamaAdapter(model="llama3.2:3b", http_client=client)
        from app.agents.tools.create_itinerary import TOOL_SPEC
        res = adapter.generate(
            [{"role": "user", "content": "plan"}],
            "sys",
            [TOOL_SPEC],
        )
        assert res.provider == "ollama"
        assert len(res.tool_calls) == 1
        assert res.tool_calls[0].name == "create_itinerary"
        assert len(res.tool_calls[0].arguments["plans"]) == 3
    finally:
        if old is None:
            os.environ.pop("OLLAMA_JSON_MODE", None)
        else:
            os.environ["OLLAMA_JSON_MODE"] = old


def test_ollama_adapter_offline_raises_failover_eligible_error():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, text="server exploded")

    client = httpx.Client(transport=httpx.MockTransport(handler))
    adapter = OllamaAdapter(model="llama3.2:3b", http_client=client)
    with pytest.raises(ProviderError) as exc_info:
        adapter.generate([{"role": "user", "content": "plan"}], "sys")
    assert exc_info.value.kind == FailureKind.SERVICE_ERROR
    assert exc_info.value.is_failover_eligible


def test_ollama_adapter_probe_uses_models_endpoint():
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(str(request.url))
        return httpx.Response(200, json={"data": [{"id": "llama3.2:3b"}]})

    client = httpx.Client(transport=httpx.MockTransport(handler))
    adapter = OllamaAdapter(model="llama3.2:3b", http_client=client)
    assert adapter.probe() is True
    assert seen == ["http://127.0.0.1:11434/v1/models"]


def test_ollama_adapter_prefers_native_route_for_tool_calls():
    """When OLLAMA_JSON_MODE=false, the adapter sends tools to native /api/chat first."""
    requests_seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests_seen.append(str(request.url))
        body = json.loads(request.content.decode())
        assert str(request.url).endswith("/api/chat")
        assert body["model"] == "llama3.2:3b"
        assert body["tools"][0]["function"]["name"] == "create_itinerary"
        assert body["options"]["num_ctx"] >= 1024  # any reasonable context window
        return httpx.Response(
            200,
            json={
                "message": {
                    "content": None,
                    "tool_calls": [
                        {
                            "function": {
                                "name": "create_itinerary",
                                "arguments": _sample_plans(2),
                            }
                        }
                    ],
                }
            },
        )

    import os
    old = os.environ.get("OLLAMA_JSON_MODE")
    os.environ["OLLAMA_JSON_MODE"] = "false"
    try:
        client = httpx.Client(transport=httpx.MockTransport(handler))
        adapter = OllamaAdapter(model="llama3.2:3b", http_client=client)
        res = adapter.generate(
            [{"role": "user", "content": "plan"}],
            "sys",
            [{"name": "create_itinerary", "description": "Make plans", "input_schema": {"type": "object"}}],
        )

        assert res.provider == "ollama"
        assert len(requests_seen) == 1  # OpenAI route untouched when native succeeds
        assert len(res.tool_calls) == 1
        assert res.tool_calls[0].name == "create_itinerary"
        assert len(res.tool_calls[0].arguments["plans"]) == 3
    finally:
        if old is None:
            os.environ.pop("OLLAMA_JSON_MODE", None)
        else:
            os.environ["OLLAMA_JSON_MODE"] = old


def test_create_itinerary_repairs_local_model_payloads():
    import json as _json

    from app.agents.tools.create_itinerary import create_itinerary as run_tool
    from app.schemas import TripRequest

    days = [
        {
            "day_number": index,
            "place_name": f"Stop {index}",
            "description": f"Day {index} plan",
            "emoji": "🌴",
            "colors": ["#111111", "#222222"],
            "coordinates": [76.2673, 9.9312],
        }
        for index in range(1, 4)
    ]
    valid = _json.dumps([{"title": "Kochi Weekend", "days": days}])

    # Reproduce both observed model flaws in one payload: the colors array is
    # wrapped in unescaped quotes, and the whole plans JSON is double-stringified
    # while containing only a single plan with no id or summary fields.
    malformed = valid.replace(
        '"colors": ["#111111", "#222222"]', '"colors": "["#111111", "#222222"]"'
    )
    double_stringified = _json.dumps(malformed)

    trip = TripRequest(
        destination="Kerala", duration_days=3, budget=20000, currency="INR", travel_style="friends"
    )
    plans = run_tool({"plans": double_stringified}, trip)

    assert len(plans) == 3  # single plan padded to the 3-plan contract
    assert all(plan.id and plan.title and plan.summary for plan in plans)
    assert all(len(plan.days) == 3 for plan in plans)
    assert [day.day_number for day in plans[0].days] == [1, 2, 3]
    assert all(len(day.colors) == 2 for plan in plans for day in plan.days)
    assert plans[0].days[0].coordinates == (76.2673, 9.9312)


def test_api_chat_and_itinerary_with_failover_and_total_failure():
    ollama_resp = NormalizedLLMResponse(
        provider="ollama",
        tool_calls=[NormalizedToolCall(name="create_itinerary", arguments=_sample_plans(2))],
    )
    orchestrator = TripMateOrchestrator(
        provider_manager=ProviderManager(
            primary=StubProvider(
                "bedrock", error=ProviderError("bedrock", FailureKind.AUTH_OR_ACCESS, "blocked")
            ),
            fallback=StubProvider("ollama", response=ollama_resp),
            max_retries=0,
        ),
        retriever=StubRetriever(),
    )
    app.dependency_overrides[chat_api.get_orchestrator] = lambda: orchestrator
    app.dependency_overrides[itinerary_api.get_orchestrator] = lambda: orchestrator

    client = TestClient(app)
    try:
        # Needs info when incomplete
        r1 = client.post("/api/chat", json={"message": "Plan Goa", "trip_request": {"destination": "Goa"}})
        assert r1.status_code == 200
        assert r1.json()["status"] == "needs_info"

        # Succeeds via Ollama failover when complete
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
                fallback=StubProvider("ollama", error=ProviderError("ollama", FailureKind.SERVICE_ERROR, "down")),
                max_retries=0,
            ),
            retriever=StubRetriever(),
        )
        app.dependency_overrides[itinerary_api.get_orchestrator] = lambda: failing_orch
        r3 = client.post("/api/itinerary/generate", json=complete)
        assert r3.status_code == 502
        assert r3.json()["code"] == "AI_UNAVAILABLE"
    finally:
        app.dependency_overrides.clear()


class StubRetriever:
    """Retriever stub exposing the minimal surface the orchestrator uses."""

    def __init__(self, chunks: list | None = None) -> None:
        self.chunks = chunks or []

    def retrieve(self, query: str, top_k: int | None = None) -> list:
        return self.chunks


def test_orchestrator_injects_rag_context_into_system_prompt():
    from app.rag import RagDocument, RetrievedChunk
    from app.schemas import TripRequest

    doc = RagDocument(
        id="kochi-overview",
        title="Kochi gateway",
        text="Fort Kochi holds the Chinese fishing nets.",
        metadata={"coordinates": [76.2673, 9.9312]},
    )
    chunk = RetrievedChunk(document=doc, score=0.9, mode="lexical")
    primary = StubProvider(
        "bedrock",
        response=NormalizedLLMResponse(
            provider="bedrock",
            tool_calls=[NormalizedToolCall(name="create_itinerary", arguments=_sample_plans(2))],
        ),
    )
    orchestrator = TripMateOrchestrator(
        provider_manager=ProviderManager(primary=primary, fallback=StubProvider("ollama"), max_retries=0),
        retriever=StubRetriever([chunk]),
    )
    trip = TripRequest(
        destination="Kochi",
        duration_days=2,
        budget=20000,
        currency="INR",
        travel_style="friends",
    )
    plans = orchestrator.generate_plans(trip)
    assert len(plans) == 3
    prompt = primary.prompts[0]
    assert "Verified destination knowledge" in prompt
    assert "Kochi gateway" in prompt
    assert "76.2673, 9.9312" in prompt
