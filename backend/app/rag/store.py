"""Local JSON document store for the lightweight TripMate RAG pipeline."""

import json
import logging
import os
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field

logger = logging.getLogger("tripmate.rag")

INGESTED_DOCS_FILE = "ingested_docs.json"
EMBEDDINGS_CACHE_FILE = "embeddings.json"


class RagDocument(BaseModel):
    """A single retrievable knowledge chunk about Kerala travel."""

    id: str
    title: str
    text: str
    metadata: dict[str, Any] = Field(default_factory=dict)
    source: str = "curated"


class RagStore:
    """Loads curated seed documents and persists ingested ones as local JSON."""

    def __init__(self, knowledge_dir: Path | None = None, runtime_dir: Path | None = None) -> None:
        self.knowledge_dir = knowledge_dir or Path(__file__).resolve().parent / "knowledge"
        runtime_default = os.getenv("RAG_STORE_DIR")
        self.runtime_dir = (
            runtime_dir
            or (Path(runtime_default) if runtime_default else self.knowledge_dir / ".runtime")
        )

    # ---------------------------------------------------------------- loading

    def _load_seed_documents(self) -> list[RagDocument]:
        docs: list[RagDocument] = []
        if not self.knowledge_dir.is_dir():
            return docs
        for path in sorted(self.knowledge_dir.glob("*.json")):
            try:
                payload = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, ValueError) as exc:
                logger.warning("Skipping unreadable RAG seed file %s: %s", path.name, exc)
                continue
            items = payload if isinstance(payload, list) else [payload]
            for item in items:
                try:
                    docs.append(RagDocument.model_validate(item))
                except Exception as exc:
                    logger.warning("Skipping malformed RAG seed doc in %s: %s", path.name, exc)
        return docs

    def _load_ingested_documents(self) -> list[RagDocument]:
        path = self.runtime_dir / INGESTED_DOCS_FILE
        if not path.is_file():
            return []
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            logger.warning("Skipping unreadable ingested docs file %s: %s", path, exc)
            return []
        docs: list[RagDocument] = []
        for item in payload if isinstance(payload, list) else []:
            try:
                docs.append(RagDocument.model_validate(item))
            except Exception:
                continue
        return docs

    def documents(self) -> list[RagDocument]:
        merged: dict[str, RagDocument] = {}
        for doc in [*self._load_seed_documents(), *self._load_ingested_documents()]:
            merged[doc.id] = doc
        return list(merged.values())

    # --------------------------------------------------------------- ingestion

    def add_documents(self, docs: list[RagDocument]) -> int:
        """Persist new documents (deduplicated by id) and return the count added."""
        if not docs:
            return 0
        existing_ids = {doc.id for doc in self.documents()}
        fresh = [doc for doc in docs if doc.id not in existing_ids]
        if not fresh:
            return 0
        stored = [*self._load_ingested_documents(), *fresh]
        self._write_runtime(INGESTED_DOCS_FILE, [doc.model_dump() for doc in stored])
        return len(fresh)

    # -------------------------------------------------------------- persistence

    def _write_runtime(self, filename: str, payload: Any) -> bool:
        try:
            self.runtime_dir.mkdir(parents=True, exist_ok=True)
            (self.runtime_dir / filename).write_text(
                json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
            )
            return True
        except OSError as exc:
            logger.warning("Could not persist RAG runtime file %s: %s", filename, exc)
            return False

    def load_embedding_cache(self) -> dict[str, list[float]]:
        path = self.runtime_dir / EMBEDDINGS_CACHE_FILE
        if not path.is_file():
            return {}
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return {}
        if not isinstance(payload, dict):
            return {}
        return {
            doc_id: vector
            for doc_id, vector in payload.items()
            if isinstance(vector, list) and vector and all(isinstance(v, (int, float)) for v in vector)
        }

    def save_embedding_cache(self, vectors: dict[str, list[float]]) -> bool:
        return self._write_runtime(EMBEDDINGS_CACHE_FILE, vectors)
