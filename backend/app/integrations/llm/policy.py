"""Local generation policy: model selection, deadline, provider availability, and hint text."""

import os


class LocalGenerationPolicy:
    """Encapsulates all configuration decisions for local (Ollama) generation."""

    def __init__(self) -> None:
        self._primary_model = os.getenv("OLLAMA_MODEL", "llama3.2:3b")
        self._fallback_model = os.getenv("OLLAMA_FALLBACK_MODEL", "").strip() or None
        self.deadline_seconds = float(os.getenv("LOCAL_GENERATION_DEADLINE_SECONDS", "300"))

    def models(self) -> list[str]:
        """Ordered list of models to try: primary, then fallback if configured and distinct."""
        if self._fallback_model and self._fallback_model != self._primary_model:
            return [self._primary_model, self._fallback_model]
        return [self._primary_model]

    @property
    def primary_model(self) -> str:
        return self._primary_model

    @property
    def fallback_model(self) -> str | None:
        return self._fallback_model if (
            self._fallback_model and self._fallback_model != self._primary_model
        ) else None

    def bedrock_credentials_present(self) -> bool:
        """Pure environment inspection — no network call."""
        if os.getenv("BEDROCK_ENABLED", "true").lower() != "true":
            return False
        # Standard AWS credential chain (key/secret, profile, container, web identity)
        if os.getenv("AWS_ACCESS_KEY_ID") and os.getenv("AWS_SECRET_ACCESS_KEY"):
            return True
        if os.getenv("AWS_PROFILE"):
            return True
        if os.getenv("AWS_CONTAINER_CREDENTIALS_RELATIVE_URI"):
            return True
        if os.getenv("AWS_WEB_IDENTITY_TOKEN_FILE"):
            return True
        return False

    def local_setup_hint(self) -> str:
        """Actionable hint naming the configured model for the operator message."""
        model = self._primary_model
        return (
            f"TripMate AI is offline right now. Start Ollama with `ollama serve`, "
            f"run `ollama pull {model}`, or configure AWS credentials for Bedrock, "
            "then try again."
        )
