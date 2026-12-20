"""POST /api/rag/query and POST /api/rag/ingest endpoints for the local RAG pipeline."""

from typing import Any

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.rag import RagDocument, RagRetriever, get_default_retriever

router = APIRouter(prefix="/api/rag", tags=["rag"])


class RagQueryRequest(BaseModel):
    query: str = Field(min_length=1)
    top_k: int | None = Field(default=None, ge=1, le=10)


class RagIngestDocument(BaseModel):
    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    text: str = Field(min_length=1)
    metadata: dict[str, Any] = Field(default_factory=dict)


class RagIngestRequest(BaseModel):
    documents: list[RagIngestDocument] = Field(min_length=1, max_length=100)


class RagResult(BaseModel):
    id: str
    title: str
    text: str
    metadata: dict[str, Any]
    score: float


def get_retriever() -> RagRetriever:
    return get_default_retriever()


@router.post("/query")
def query_rag(
    payload: RagQueryRequest,
    retriever: RagRetriever = Depends(get_retriever),
):
    try:
        chunks = retriever.retrieve(payload.query, top_k=payload.top_k)
    except Exception:
        return JSONResponse(
            status_code=500,
            content={"status": "error", "code": "RAG_UNAVAILABLE", "message": "Retrieval failed."},
        )
    mode = chunks[0].mode if chunks else "none"
    return {
        "query": payload.query,
        "mode": mode,
        "results": [
            RagResult(
                id=chunk.document.id,
                title=chunk.document.title,
                text=chunk.document.text,
                metadata=chunk.document.metadata,
                score=chunk.score,
            )
            for chunk in chunks
        ],
    }


@router.post("/ingest")
def ingest_rag(
    payload: RagIngestRequest,
    retriever: RagRetriever = Depends(get_retriever),
):
    docs = [
        RagDocument(
            id=item.id,
            title=item.title,
            text=item.text,
            metadata=item.metadata,
            source="ingested",
        )
        for item in payload.documents
    ]
    ingested = retriever.store.add_documents(docs)
    # Drop cached vectors for the touched ids so the next query re-embeds them.
    for doc in docs:
        retriever._embeddings.pop(doc.id, None)
    retriever.store.save_embedding_cache(retriever._embeddings)
    return {
        "ingested": ingested,
        "total_documents": len(retriever.store.documents()),
    }
