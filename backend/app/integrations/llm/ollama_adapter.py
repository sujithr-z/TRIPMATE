"""Local Ollama adapter: native /api/chat for tool calls, OpenAI-compatible otherwise."""

import json
import os
import time
from typing import Any

import httpx

from app.integrations.llm.base import (
    FailureKind,
    LLMProvider,
    NormalizedLLMResponse,
    NormalizedToolCall,
    ProviderError,
)


def _to_openai_tools(tools: list[dict[str, Any]] | None) -> list[dict[str, Any]] | None:
    if not tools:
        return None
    return [
        {
            "type": "function",
            "function": {
                "name": tool["name"],
                "description": tool.get("description", ""),
                "parameters": tool.get("input_schema", {"type": "object"}),
            },
        }
        for tool in tools
    ]


class OllamaAdapter(LLMProvider):
    """Fallback LLM provider backed by a locally running Ollama server."""

    name = "ollama"

    def __init__(
        self,
        model: str | None = None,
        base_url: str | None = None,
        api_key: str | None = None,
        timeout_seconds: float | None = None,
        http_client: httpx.Client | None = None,
        num_ctx: int | None = None,
        fallback_model: str | None = None,
    ) -> None:
        self.model = model or os.getenv("OLLAMA_MODEL", "llama3.2:3b")
        self.base_url = (
            base_url or os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434/v1")
        ).rstrip("/")
        self.api_key = api_key if api_key is not None else os.getenv("OLLAMA_API_KEY", "")
        self.timeout_seconds = timeout_seconds if timeout_seconds is not None else float(
            os.getenv("OLLAMA_TIMEOUT_SECONDS", "300")
        )
        self.num_ctx = num_ctx or int(os.getenv("OLLAMA_NUM_CTX", "4096"))
        self._http_client = http_client
        # Optional faster fallback model retried once on TIMEOUT or INVALID_RESPONSE.
        _fb = fallback_model if fallback_model is not None else os.getenv("OLLAMA_FALLBACK_MODEL", "").strip()
        self.fallback_model: str | None = _fb if _fb and _fb != self.model else None

    def _native_base_url(self) -> str:
        """Strip the OpenAI-compatible `/v1` suffix to reach Ollama's native API."""
        if self.base_url.endswith("/v1"):
            return self.base_url[: -len("/v1")]
        return self.base_url

    def _headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        return headers

    def _post(self, url: str, payload: dict[str, Any]) -> httpx.Response:
        if self._http_client is not None:
            return self._http_client.post(
                url, headers=self._headers(), json=payload, timeout=self.timeout_seconds
            )
        with httpx.Client(timeout=self.timeout_seconds, trust_env=False) as client:
            return client.post(url, headers=self._headers(), json=payload)

    def _native_payload(
        self,
        model: str,
        messages: list[dict[str, Any]],
        system_prompt: str,
        openai_tools: list[dict[str, Any]] | None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "model": model,
            "messages": [{"role": "system", "content": system_prompt}, *messages],
            "stream": False,
            "options": {"temperature": 0.2, "num_ctx": self.num_ctx},
        }
        if openai_tools:
            payload["tools"] = openai_tools
        return payload

    def _openai_payload(
        self,
        model: str,
        messages: list[dict[str, Any]],
        system_prompt: str,
        openai_tools: list[dict[str, Any]] | None,
    ) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "model": model,
            "messages": [{"role": "system", "content": system_prompt}, *messages],
            "temperature": 0.2 if openai_tools else 0.4,
            "num_ctx": self.num_ctx,
        }
        if openai_tools:
            payload["tools"] = openai_tools
        return payload

    def _classify_status(self, resp: httpx.Response, model: str | None = None) -> ProviderError | None:
        if resp.status_code == 429:
            return ProviderError(self.name, FailureKind.THROTTLING, resp.text)
        if resp.status_code in {401, 403}:
            return ProviderError(self.name, FailureKind.AUTH_OR_ACCESS, resp.text)
        if resp.status_code >= 500:
            return ProviderError(self.name, FailureKind.SERVICE_ERROR, resp.text)
        if resp.status_code >= 400:
            pull_model = model or self.model
            return ProviderError(
                self.name,
                FailureKind.INVALID_RESPONSE,
                f"Ollama rejected the request — model may not be pulled. "
                f"Run: ollama pull {pull_model}",
            )
        return None

    @staticmethod
    def _synthesize_tool_call_from_text(
        content: Any, openai_tools: list[dict[str, Any]] | None
    ) -> list[NormalizedToolCall]:
        """Local models sometimes print the plans JSON as prose instead of a tool
        call; salvage it into the single requested tool's arguments.

        Handles three output shapes:
        - A bare JSON array:  [{"id":"plan-1",...}, ...]
        - A JSON object:      {"plans": [...]}  (with or without prose prefix)
        - Prose wrapping either of the above
        """
        if not openai_tools or not isinstance(content, str):
            return []
        text = content.strip()
        # Accept text that contains either an array or an object — both carry plans.
        if "[" not in text and "{" not in text:
            return []
        # Also accept objects like {"plans":[...]} even if no bare [ at root level
        if "[" not in text and "{" in text:
            pass  # fall through to parse attempt
        plans: Any = None
        try:
            plans = json.loads(text)
        except ValueError:
            # Try slicing out a JSON array first, then a JSON object.
            arr_start = text.find("[")
            arr_end = text.rfind("]")
            obj_start = text.find("{")
            obj_end = text.rfind("}")
            candidate: str | None = None
            if arr_start != -1 and arr_end > arr_start:
                candidate = text[arr_start : arr_end + 1]
            elif obj_start != -1 and obj_end > obj_start:
                candidate = text[obj_start : obj_end + 1]
            if candidate:
                try:
                    plans = json.loads(candidate)
                except ValueError:
                    plans = None
        if isinstance(plans, dict):
            plans = plans.get("plans")
        if not isinstance(plans, list) or not plans:
            return []
        return [
            NormalizedToolCall(
                id="ollama-tool-call-synthesized",
                name=openai_tools[0]["function"]["name"],
                arguments={"plans": plans},
            )
        ]

    def generate(
        self,
        messages: list[dict[str, Any]],
        system_prompt: str,
        tools: list[dict[str, Any]] | None = None,
    ) -> NormalizedLLMResponse:
        openai_tools = _to_openai_tools(tools)

        # Model ladder: try primary model first; on TIMEOUT or INVALID_RESPONSE retry
        # once with the fallback model (OLLAMA_FALLBACK_MODEL, e.g. llama3.2:1b).
        models_to_try: list[str] = [self.model]
        if self.fallback_model:
            models_to_try.append(self.fallback_model)

        overall_last_error: ProviderError | None = None

        for model in models_to_try:
            result = self._try_model(model, messages, system_prompt, openai_tools)
            if isinstance(result, NormalizedLLMResponse):
                return result
            # result is a ProviderError — only escalate to fallback model on slow/bad output
            if result.kind not in {FailureKind.TIMEOUT, FailureKind.INVALID_RESPONSE}:
                raise result  # SERVICE_ERROR, AUTH, THROTTLE: no point trying a smaller model
            overall_last_error = result

        assert overall_last_error is not None
        raise overall_last_error

    def _try_model(
        self,
        model: str,
        messages: list[dict[str, Any]],
        system_prompt: str,
        openai_tools: list[dict[str, Any]] | None,
    ) -> "NormalizedLLMResponse | ProviderError":
        """Attempt generation on one model across the route ladder.

        When OLLAMA_JSON_MODE=true (default), the tool schema is replaced with an
        inline JSON-in-prompt instruction so small local models don't stall computing
        a tool-call envelope. The salvage path in the adapter and the coercion/repair
        pipeline in create_itinerary.py decode the resulting prose JSON.
        """
        json_mode = os.getenv("OLLAMA_JSON_MODE", "true").lower() == "true"
        effective_tools = openai_tools

        # In JSON mode, replace the tool schema with an inline JSON structure prompt.
        # This avoids the multi-second overhead of small models formatting a tool-call
        # envelope while the salvage path still recovers the plans array from prose.
        if json_mode and openai_tools:
            effective_tools = None
            tool_name = openai_tools[0]["function"]["name"]
            system_prompt = (
                system_prompt
                + f"\n\nRespond ONLY with a raw JSON array (no markdown, no prose) "
                f"as the value for the '{tool_name}' field. "
                "Format: [{{\"id\":\"plan-1\",\"title\":\"...\",\"summary\":\"...\","
                "\"days\":[{{\"day_number\":1,\"place_name\":\"...\","
                "\"description\":\"...\",\"emoji\":\"🌴\","
                "\"colors\":[\"#9bd9a8\",\"#2e9e5b\"],"
                "\"coordinates\":[lon,lat]}}]}},...] "
                "Output ONLY the JSON array, nothing else."
            )

        # Route ladder: tool calls go to native /api/chat first, then OpenAI route.
        attempts: list[tuple[str, dict[str, Any]]] = [
            (
                f"{self.base_url}/chat/completions",
                self._openai_payload(model, messages, system_prompt, effective_tools),
            )
        ]
        if effective_tools or not json_mode:
            attempts.insert(
                0,
                (
                    f"{self._native_base_url()}/api/chat",
                    self._native_payload(model, messages, system_prompt, effective_tools),
                ),
            )
        else:
            # JSON mode with no tools: use native route (faster, no tool schema processing)
            attempts = [
                (
                    f"{self._native_base_url()}/api/chat",
                    self._native_payload(model, messages, system_prompt, None),
                )
            ]

        start = time.perf_counter()
        last_error: ProviderError | None = None
        for url, payload in attempts:
            try:
                resp = self._post(url, payload)
            except httpx.TimeoutException as exc:
                last_error = ProviderError(self.name, FailureKind.TIMEOUT, str(exc))
                continue
            except httpx.HTTPError as exc:
                last_error = ProviderError(
                    self.name, FailureKind.SERVICE_ERROR, f"Ollama unreachable: {exc}"
                )
                continue

            status_error = self._classify_status(resp, model)
            if status_error is not None:
                last_error = status_error
                continue
            try:
                body = resp.json()
            except ValueError as exc:
                last_error = ProviderError(
                    self.name, FailureKind.INVALID_RESPONSE, f"Malformed Ollama response: {exc}"
                )
                continue
            if url.endswith("/api/chat"):
                message = body.get("message") or {}
                content = message.get("content")
                raw_tool_calls = message.get("tool_calls") or []
            else:
                try:
                    message = body["choices"][0]["message"]
                    content = message.get("content")
                    raw_tool_calls = message.get("tool_calls") or []
                except (KeyError, IndexError) as exc:
                    last_error = ProviderError(
                        self.name,
                        FailureKind.INVALID_RESPONSE,
                        f"Malformed Ollama response: {exc}",
                    )
                    continue

            tool_calls = self._parse_tool_calls(raw_tool_calls)
            # In JSON mode we stripped the tool schema, so the model responds in prose;
            # synthesize a tool call from any JSON array in the content.
            if not tool_calls and openai_tools:
                tool_calls = self._synthesize_tool_call_from_text(content, openai_tools)
            # Return if we got tool calls, or if no tools were requested in the first place.
            if tool_calls or not openai_tools:
                return NormalizedLLMResponse(
                    provider=self.name,
                    text=content,
                    tool_calls=tool_calls,
                    latency_ms=(time.perf_counter() - start) * 1000.0,
                    raw=body,
                )
            last_error = ProviderError(
                self.name,
                FailureKind.INVALID_RESPONSE,
                f"Ollama ({model}) returned no tool call",
            )

        assert last_error is not None
        return last_error

    def _parse_tool_calls(self, raw_tool_calls: list[Any]) -> list[NormalizedToolCall]:
        calls: list[NormalizedToolCall] = []
        for tc in raw_tool_calls:
            fn = tc.get("function", {}) if isinstance(tc, dict) else {}
            raw_args = fn.get("arguments", "{}")
            try:
                args = json.loads(raw_args) if isinstance(raw_args, str) else dict(raw_args or {})
            except ValueError as exc:
                raise ProviderError(
                    self.name,
                    FailureKind.INVALID_RESPONSE,
                    f"Invalid tool arguments JSON: {exc}",
                ) from exc
            calls.append(
                NormalizedToolCall(
                    id=tc.get("id", "ollama-tool-call-1") if isinstance(tc, dict) else "ollama-tool-call-1",
                    name=fn.get("name", ""),
                    arguments=args,
                )
            )
        return calls

    def probe(self, timeout_seconds: float = 2.0) -> bool:
        """Cheap health check against Ollama's /models endpoint."""
        url = f"{self.base_url}/models"
        try:
            if self._http_client is not None:
                resp = self._http_client.get(url, timeout=timeout_seconds)
            else:
                with httpx.Client(timeout=timeout_seconds, trust_env=False) as client:
                    resp = client.get(url)
            return resp.status_code == 200
        except httpx.HTTPError:
            return False
