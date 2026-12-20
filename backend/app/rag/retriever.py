"""Hybrid retriever: Ollama embeddings with an automatic BM25 lexical fallback."""

import logging
import os
from dataclasses import dataclass
from typing import Protocol

import numpy as np

from app.rag.lexical import LexicalIndex, tokenize
from app.rag.store import RagDocument, RagStore

logger = logging.getLogger("tripmate.rag")


class EmbeddingProvider(Protocol):
    def embed(self, texts: list[str]) -> list[list[float]] | None: ...


@dataclass
class RetrievedChunk:
    """A scored knowledge chunk returned by the retriever."""

    document: RagDocument
    score: float
    mode: str


class RagRetriever:
    """Retrieves top-k Kerala knowledge chunks, dense-first with lexical fallback."""

    def __init__(
        self,
        store: RagStore | None = None,
        embedder: EmbeddingProvider | None = None,
        top_k: int | None = None,
    ) -> None:
        self.store = store or RagStore()
        self.embedder = embedder
        self.top_k = top_k or int(os.getenv("RAG_TOP_K", "2"))
        self._embeddings: dict[str, list[float]] = self.store.load_embedding_cache()
        self._embedder_unavailable = False

    # ------------------------------------------------------------------ public

    def retrieve(self, query: str, top_k: int | None = None) -> list[RetrievedChunk]:
        if os.getenv("RAG_ENABLED", "true").lower() != "true":
            return []
        docs = self.store.documents()
        if not docs or not query.strip():
            return []
        limit = max(1, top_k or self.top_k)

        chunks = self._retrieve_dense(query, docs)
        if chunks is None:
            chunks = self._retrieve_lexical(query, docs)
        return chunks[:limit]

    # ------------------------------------------------------------------ dense

    def _retrieve_dense(
        self, query: str, docs: list[RagDocument]
    ) -> list[RetrievedChunk] | None:
        if self.embedder is None or self._embedder_unavailable:
            return None

        missing = [doc for doc in docs if doc.id not in self._embeddings]
        if missing:
            vectors = self.embedder.embed([f"{doc.title}. {doc.text}" for doc in missing])
            if vectors is None:
                self._mark_embedder_offline()
                return None
            for doc, vector in zip(missing, vectors):
                self._embeddings[doc.id] = vector
            self.store.save_embedding_cache(self._embeddings)

        query_vectors = self.embedder.embed([query])
        if query_vectors is None:
            self._mark_embedder_offline()
            return None

        ranked = self._cosine_ranked(query_vectors[0], docs)
        if not ranked:
            return None
        return [
            RetrievedChunk(document=doc, score=float(score), mode="embedding")
            for doc, score in ranked
        ]

    def _mark_embedder_offline(self) -> None:
        self._embedder_unavailable = True
        logger.info("Ollama embeddings unavailable; using lexical BM25 retrieval")

    def _cosine_ranked(
        self, query_vector: list[float], docs: list[RagDocument]
    ) -> list[tuple[RagDocument, float]]:
        indexed = [
            (doc, self._embeddings[doc.id]) for doc in docs if doc.id in self._embeddings
        ]
        if not indexed:
            return []
        query = np.asarray(query_vector, dtype=np.float64)
        matrix = np.asarray([vector for _, vector in indexed], dtype=np.float64)
        query_norm = np.linalg.norm(query)
        doc_norms = np.linalg.norm(matrix, axis=1)
        if query_norm == 0.0 or not np.any(doc_norms > 0.0):
            return []
        sims = (matrix @ query) / (doc_norms * query_norm)
        ranked: list[tuple[RagDocument, float]] = []
        for position in np.argsort(-sims):
            doc, _ = indexed[int(position)]
            ranked.append((doc, float(sims[position])))
        return ranked

    # ---------------------------------------------------------------- lexical

    def _retrieve_lexical(self, query: str, docs: list[RagDocument]) -> list[RetrievedChunk]:
        index = LexicalIndex([tokenize(f"{doc.title} {doc.text}") for doc in docs])
        query_tokens = tokenize(query)
        scored = [
            (doc, index.score(query_tokens, position))
            for position, doc in enumerate(docs)
        ]
        scored.sort(key=lambda pair: pair[1], reverse=True)
        return [
            RetrievedChunk(document=doc, score=float(score), mode="lexical")
            for doc, score in scored
        ]


_DEFAULT_RETRIEVER: RagRetriever | None = None


def get_default_retriever() -> RagRetriever:
    """Process-wide default retriever (Ollama embeddings + curated Kerala seeds)."""
    global _DEFAULT_RETRIEVER
    if _DEFAULT_RETRIEVER is None:
        from app.rag.embeddings import OllamaEmbedder

        _DEFAULT_RETRIEVER = RagRetriever(store=RagStore(), embedder=OllamaEmbedder())
    return _DEFAULT_RETRIEVER
