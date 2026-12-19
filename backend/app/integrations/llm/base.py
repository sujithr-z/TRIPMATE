"""Common LLM provider interface, normalized response models, and failure classification."""

from abc import ABC, abstractmethod
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class FailureKind(str, Enum):
    """Classification of errors so user validation errors never trigger failover."""

    USER_VALIDATION = "user_validation"
    TIMEOUT = "timeout"
    THROTTLING = "throttling"
    AUTH_OR_ACCESS = "auth_or_access"
    SERVICE_ERROR = "service_error"
    INVALID_RESPONSE = "invalid_response"


class ProviderError(Exception):
    """Normalized exception raised by LLM adapters."""

    def __init__(self, provider: str, kind: FailureKind, message: str) -> None:
        super().__init__(f"[{provider}:{kind.value}] {message}")
        self.provider = provider
        self.kind = kind
        self.message = message

    @property
    def is_failover_eligible(self) -> bool:
        return self.kind != FailureKind.USER_VALIDATION


class NormalizedToolCall(BaseModel):
    """Provider-agnostic tool call extracted from an LLM response."""

    id: str = "tool-call-1"
    name: str
    arguments: dict[str, Any] = Field(default_factory=dict)


class NormalizedLLMResponse(BaseModel):
    """Shared internal schema returned by every LLM provider adapter."""

    provider: str
    text: str | None = None
    tool_calls: list[NormalizedToolCall] = Field(default_factory=list)
    latency_ms: float = 0.0
    raw: dict[str, Any] | None = None


class LLMProvider(ABC):
    """Common interface implemented by Bedrock and Hugging Face adapters."""

    name: str

    @abstractmethod
    def generate(
        self,
        messages: list[dict[str, Any]],
        system_prompt: str,
        tools: list[dict[str, Any]] | None = None,
    ) -> NormalizedLLMResponse:
        """Send normalized conversation messages and optional tool specs to the provider."""

    @abstractmethod
    def probe(self) -> bool:
        """Lightweight health probe used to restore a degraded primary provider."""
