"""Amazon Bedrock adapter wrapping the existing BedrockClient."""

import time
from typing import Any

from botocore.exceptions import BotoCoreError, ClientError, ReadTimeoutError

from app.integrations.bedrock import BedrockClient
from app.integrations.llm.base import (
    FailureKind,
    LLMProvider,
    NormalizedLLMResponse,
    NormalizedToolCall,
    ProviderError,
)


def _classify_bedrock_error(exc: Exception) -> FailureKind:
    if isinstance(exc, ReadTimeoutError):
        return FailureKind.TIMEOUT
    if isinstance(exc, ClientError):
        code = exc.response.get("Error", {}).get("Code", "")
        msg = exc.response.get("Error", {}).get("Message", "")
        if code in {"ThrottlingException", "TooManyRequestsException"}:
            return FailureKind.THROTTLING
        if code in {"AccessDeniedException", "UnrecognizedClientException"}:
            return FailureKind.AUTH_OR_ACCESS
        if code == "ValidationException" and "Operation not allowed" in msg:
            return FailureKind.AUTH_OR_ACCESS
        if code == "ModelTimeoutException":
            return FailureKind.TIMEOUT
        return FailureKind.SERVICE_ERROR
    if isinstance(exc, BotoCoreError):
        return FailureKind.SERVICE_ERROR
    return FailureKind.SERVICE_ERROR


def _to_bedrock_tool_config(tools: list[dict[str, Any]] | None) -> dict[str, Any] | None:
    if not tools:
        return None
    specs = []
    for tool in tools:
        specs.append(
            {
                "toolSpec": {
                    "name": tool["name"],
                    "description": tool.get("description", ""),
                    "inputSchema": {"json": tool.get("input_schema", {"type": "object"})},
                }
            }
        )
    return {"tools": specs}


def _to_bedrock_messages(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    converted: list[dict[str, Any]] = []
    for msg in messages:
        role = msg.get("role", "user")
        content = msg.get("content", "")
        if isinstance(content, list):
            converted.append({"role": role, "content": content})
        else:
            converted.append({"role": role, "content": [{"text": str(content)}]})
    return converted


class BedrockAdapter(LLMProvider):
    """Adapter that preserves app.integrations.bedrock.BedrockClient."""

    name = "bedrock"

    def __init__(
        self,
        client: BedrockClient | None = None,
        timeout_seconds: float = 15.0,
    ) -> None:
        self.client = client or BedrockClient()
        self.timeout_seconds = timeout_seconds

    def generate(
        self,
        messages: list[dict[str, Any]],
        system_prompt: str,
        tools: list[dict[str, Any]] | None = None,
    ) -> NormalizedLLMResponse:
        start = time.perf_counter()
        try:
            raw = self.client.converse(
                messages=_to_bedrock_messages(messages),
                system_prompt=system_prompt,
                tool_config=_to_bedrock_tool_config(tools),
            )
        except Exception as exc:
            kind = _classify_bedrock_error(exc)
            raise ProviderError(self.name, kind, str(exc)) from exc

        latency_ms = (time.perf_counter() - start) * 1000.0
        blocks = raw.get("output", {}).get("message", {}).get("content", [])
        text_parts: list[str] = []
        tool_calls: list[NormalizedToolCall] = []

        for block in blocks:
            if "text" in block:
                text_parts.append(block["text"])
            elif "toolUse" in block:
                tu = block["toolUse"]
                tool_calls.append(
                    NormalizedToolCall(
                        id=tu.get("toolUseId", "tool-call-1"),
                        name=tu["name"],
                        arguments=tu.get("input", {}),
                    )
                )

        return NormalizedLLMResponse(
            provider=self.name,
            text="\n".join(text_parts) if text_parts else None,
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
