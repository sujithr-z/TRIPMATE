"""Hugging Face Inference Providers adapter (OpenAI-compatible router)."""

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


class HuggingFaceAdapter(LLMProvider):
    """Fallback LLM provider using Hugging Face's OpenAI-compatible router."""

    name = "huggingface"

    def __init__(
        self,
        token: str | None = None,
        model: str | None = None,
        base_url: str = "https://router.huggingface.co/v1",
        timeout_seconds: float = 20.0,
        http_client: httpx.Client | None = None,
    ) -> None:
        self.token = token if token is not None else os.getenv("HF_TOKEN", "")
        self.model = model or os.getenv("HF_MODEL", "Qwen/Qwen3-8B")
        self.base_url = base_url.rstrip("/")
        self.timeout_seconds = timeout_seconds
        self._http_client = http_client

    def generate(
        self,
        messages: list[dict[str, Any]],
        system_prompt: str,
        tools: list[dict[str, Any]] | None = None,
    ) -> NormalizedLLMResponse:
        if not self.token:
            raise ProviderError(self.name, FailureKind.AUTH_OR_ACCESS, "HF_TOKEN is not configured")

        payload: dict[str, Any] = {
            "model": self.model,
            "messages": [{"role": "system", "content": system_prompt}, *messages],
            "temperature": 0.4,
        }
        openai_tools = _to_openai_tools(tools)
        if openai_tools:
            payload["tools"] = openai_tools

        headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json",
        }
        url = f"{self.base_url}/chat/completions"

        start = time.perf_counter()
        try:
            if self._http_client is not None:
                resp = self._http_client.post(
                    url, headers=headers, json=payload, timeout=self.timeout_seconds
                )
            else:
                with httpx.Client(timeout=self.timeout_seconds) as client:
                    resp = client.post(url, headers=headers, json=payload)
        except httpx.TimeoutException as exc:
            raise ProviderError(self.name, FailureKind.TIMEOUT, str(exc)) from exc
        except httpx.HTTPError as exc:
            raise ProviderError(self.name, FailureKind.SERVICE_ERROR, str(exc)) from exc

        latency_ms = (time.perf_counter() - start) * 1000.0

        if resp.status_code == 429:
            raise ProviderError(self.name, FailureKind.THROTTLING, resp.text)
        if resp.status_code in {401, 403}:
            raise ProviderError(self.name, FailureKind.AUTH_OR_ACCESS, resp.text)
        if resp.status_code >= 500:
            raise ProviderError(self.name, FailureKind.SERVICE_ERROR, resp.text)
        if resp.status_code >= 400:
            raise ProviderError(self.name, FailureKind.INVALID_RESPONSE, resp.text)

        try:
            raw = resp.json()
            choice_msg = raw["choices"][0]["message"]
        except (ValueError, KeyError, IndexError) as exc:
            raise ProviderError(
                self.name, FailureKind.INVALID_RESPONSE, f"Malformed HF response: {exc}"
            ) from exc

        tool_calls: list[NormalizedToolCall] = []
        for tc in choice_msg.get("tool_calls") or []:
            fn = tc.get("function", {})
            raw_args = fn.get("arguments", "{}")
            try:
                args = json.loads(raw_args) if isinstance(raw_args, str) else dict(raw_args)
            except ValueError as exc:
                raise ProviderError(
                    self.name,
                    FailureKind.INVALID_RESPONSE,
                    f"Invalid tool arguments JSON: {exc}",
                ) from exc
            tool_calls.append(
                NormalizedToolCall(
                    id=tc.get("id", "hf-tool-call-1"),
                    name=fn.get("name", ""),
                    arguments=args,
                )
            )

        return NormalizedLLMResponse(
            provider=self.name,
            text=choice_msg.get("content"),
            tool_calls=tool_calls,
            latency_ms=latency_ms,
            raw=raw,
        )

    def probe(self) -> bool:
        try:
            self.generate(
                messages=[{"role": "user", "content": "ping"}],
                system_prompt="Reply with ok.",
                tools=None,
            )
            return True
        except ProviderError:
            return False
