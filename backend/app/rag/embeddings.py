"""Ollama-backed embeddings with graceful offline behaviour.

The embedder talks to Ollama's OpenAI-compatible `/embeddings` endpoint. It
never raises: when the embedding model is not pulled or Ollama is offline it
returns ``None`` so the retriever can fall back to lexical BM25 scoring.
"""

import os
from typing import Any

import httpx


class OllamaEmbedder:
    """Dense text embedder backed by a local Ollama server."""

    def __init__(
        self,
        model: str | None = None,
        base_url: str | None = None,
        timeout_seconds: float | None = None,
        http_client: httpx.Client | None = None,
    ) -> None:
        self.model = model or os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")
        self.base_url = (
            base_url or os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434/v1")
        ).rstrip("/")
        self.timeout_seconds = (
            timeout_seconds
            if timeout_seconds is not None
            else float(os.getenv("OLLAMA_EMBED_TIMEOUT_SECONDS", "30"))
        )
        self._http_client = http_client

    def _native_base_url(self) -> str:
        """Strip the OpenAI-compatible `/v1` suffix to reach Ollama's native API."""
        if self.base_url.endswith("/v1"):
            return self.base_url[: -len("/v1")]
        return self.base_url

    def _post(self, url: str, payload: dict[str, Any]) -> httpx.Response | None:
        try:
            if self._http_client is not None:
                return self._http_client.post(
                    url, headers=self._headers(), json=payload, timeout=self.timeout_seconds
                )
            with httpx.Client(timeout=self.timeout_seconds, trust_env=False) as client:
                return client.post(url, headers=self._headers(), json=payload)
        except httpx.HTTPError:
            return None

    @staticmethod
    def _headers() -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        api_key = os.getenv("OLLAMA_API_KEY", "")
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"
        return headers

    def embed(self, texts: list[str]) -> list[list[float]] | None:
        """Embed a batch of texts, or return None when embeddings are unavailable."""
        if not texts:
            return []

        # Prefer Ollama's native /api/embed endpoint: some Ollama builds (e.g.
        # 0.40.x) hang on the OpenAI-compatible /v1/embeddings route.
        native = self._post(
            f"{self._native_base_url()}/api/embed",
            {"model": self.model, "input": texts},
        )
        if native is not None and native.status_code == 200:
            try:
                raw = native.json()
                vectors = [list(map(float, vector)) for vector in raw["embeddings"]]
            except (ValueError, KeyError, TypeError, IndexError):
                vectors = None
            if (
                vectors is not None
                and len(vectors) == len(texts)
                and vectors
                and all(len(vector) == len(vectors[0]) and vector for vector in vectors)
            ):
                return vectors

        # Fall back to the OpenAI-compatible /v1/embeddings shape (proxies, newer builds).
        resp = self._post(
            f"{self.base_url}/embeddings",
            {"model": self.model, "input": texts},
        )
        if resp is None or resp.status_code != 200:
            return None
        try:
            raw = resp.json()
            data = sorted(raw["data"], key=lambda item: item.get("index", 0))
            vectors = [list(map(float, item["embedding"])) for item in data]
        except (ValueError, KeyError, TypeError, IndexError):
            return None

        if len(vectors) != len(texts) or not vectors or not vectors[0]:
            return None
        width = len(vectors[0])
        if any(len(vector) != width for vector in vectors):
            return None
        return vectors
