"""Tests for the lightweight local RAG pipeline (store, hybrid retriever, API routes)."""

import json

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.rag import (
    OllamaEmbedder,
    RagDocument,
    RagRetriever,
    RagStore,
)
from app.rag.lexical import LexicalIndex, tokenize


class ScriptedEmbedder:
    """Deterministic embedder standing in for Ollama's nomic-embed-text."""

    def __init__(self, unavailable: bool = False) -> None:
        self.unavailable = unavailable
        self.calls = 0

    @staticmethod
    def _vector_for(text: str) -> list[float]:
        tokens = tokenize(text)
        return [
            1.0 if "kochi" in tokens else 0.0,
            1.0 if "houseboat" in tokens or "backwater" in tokens or "backwaters" in tokens else 0.0,
            1.0 if "munnar" in tokens else 0.0,
            1.0 if "tea" in tokens else 0.0,
        ]

    def embed(self, texts: list[str]) -> list[list[float]] | None:
        self.calls += 1
        if self.unavailable:
            return None
        return [self._vector_for(text) for text in texts]


def _temp_store(tmp_path, docs: list[RagDocument]) -> RagStore:
    knowledge = tmp_path / "knowledge"
    knowledge.mkdir()
    (knowledge / "seed.json").write_text(
        json.dumps([doc.model_dump() for doc in docs]), encoding="utf-8"
    )
    return RagStore(knowledge_dir=knowledge, runtime_dir=tmp_path / "runtime")


def _docs() -> list[RagDocument]:
    return [
        RagDocument(
            id="kochi",
            title="Kochi",
            text="Kochi holds Fort Kochi, the Chinese fishing nets, and Kathakali shows.",
            metadata={"coordinates": [76.2673, 9.9312]},
        ),
        RagDocument(
            id="alleppey",
            title="Alleppey backwaters",
            text="Alleppey houseboat cruises cross the Vembanad backwaters overnight.",
            metadata={"coordinates": [76.3363, 9.4989]},
        ),
        RagDocument(
            id="munnar",
            title="Munnar tea hills",
            text="Munnar tea estates and Eravikulam National Park sit at 1,600 m elevation.",
            metadata={"coordinates": [77.0595, 10.0889]},
        ),
    ]


def test_seeded_knowledge_base_loads_and_ranks_lexically():
    store = RagStore()  # real curated Kerala seeds
    docs = store.documents()
    assert len(docs) >= 10
    assert any(doc.id == "munnar-overview" for doc in docs)
    assert all(doc.metadata.get("coordinates") for doc in docs if doc.metadata.get("coordinates"))

    retriever = RagRetriever(store=store, embedder=None, top_k=3)
    chunks = retriever.retrieve("houseboat backwaters Alleppey overnight cruise")
    assert chunks, "curated seeds should rank lexically"
    assert chunks[0].document.id == "alleppey-backwaters"
    assert chunks[0].mode == "lexical"
    assert len(chunks) == 3

    cliff = RagRetriever(store=store, embedder=None).retrieve("Varkala cliff beach temple")[0]
    assert cliff.document.id == "varkala-cliff-beach"


def test_lexical_index_scores_relevant_docs_higher():
    index = LexicalIndex([tokenize("munnar tea estates"), tokenize("alleppey houseboat backwaters")])
    munnar_score = index.score(["munnar", "tea"], 0)
    alleppey_score = index.score(["munnar", "tea"], 1)
    assert munnar_score > 0.0
    assert alleppey_score == 0.0


def test_dense_retrieval_used_when_embeddings_available(tmp_path):
    store = _temp_store(tmp_path, _docs())
    retriever = RagRetriever(store=store, embedder=ScriptedEmbedder(), top_k=2)

    chunks = retriever.retrieve("munnar tea plantations")
    assert chunks[0].mode == "embedding"
    assert chunks[0].document.id == "munnar"
    assert chunks[0].score == pytest.approx(1.0)


    # Document vectors were cached to the runtime dir for the next process.
    cached = store.load_embedding_cache()
    assert set(cached) == {"kochi", "alleppey", "munnar"}


def test_dense_retrieval_falls_back_to_bm25_when_embeddings_offline(tmp_path):
    store = _temp_store(tmp_path, _docs())
    embedder = ScriptedEmbedder(unavailable=True)
    retriever = RagRetriever(store=store, embedder=embedder, top_k=1)

    chunks = retriever.retrieve("alleppey houseboat overnight")
    assert embedder.calls >= 1
    assert chunks[0].mode == "lexical"
    assert chunks[0].document.id == "alleppey"


def test_ingest_persists_and_dedupes_documents(tmp_path):
    store = _temp_store(tmp_path, _docs())
    added = store.add_documents(
        [RagDocument(id="bekal", title="Bekal Fort", text="Sea fort in Kasaragod.")]
    )
    assert added == 1
    assert [doc.id for doc in store.documents()].count("bekal") == 1

    # Re-ingesting the same id adds nothing.
    assert (
        store.add_documents(
            [RagDocument(id="bekal", title="Bekal Fort", text="Sea fort in Kasaragod.")]
        )
        == 0
    )
    # Persisted across a fresh store instance pointed at the same runtime dir.
    reloaded = RagStore(knowledge_dir=tmp_path / "knowledge", runtime_dir=tmp_path / "runtime")
    assert any(doc.id == "bekal" for doc in reloaded.documents())


def test_rag_query_and_ingest_endpoints(tmp_path):
    from app.api import rag as rag_api
    from app.rag import get_default_retriever

    store = _temp_store(tmp_path, _docs())
    retriever = RagRetriever(store=store, embedder=ScriptedEmbedder(), top_k=2)
    app.dependency_overrides[rag_api.get_retriever] = lambda: retriever
    app.dependency_overrides[get_default_retriever] = lambda: retriever
    client = TestClient(app)
    try:
        r_query = client.post("/api/rag/query", json={"query": "munnar tea estates"})
        assert r_query.status_code == 200
        body = r_query.json()
        assert body["mode"] == "embedding"
        assert body["results"][0]["id"] == "munnar"
        assert body["results"][0]["metadata"]["coordinates"] == [77.0595, 10.0889]

        r_ingest = client.post(
            "/api/rag/ingest",
            json={
                "documents": [
                    {
                        "id": "bekal",
                        "title": "Bekal Fort",
                        "text": "Laterite sea fort in Kasaragod.",
                        "metadata": {"place": "Bekal"},
                    }
                ]
            },
        )
        assert r_ingest.status_code == 200
        assert r_ingest.json()["ingested"] == 1
        assert r_ingest.json()["total_documents"] == 4

        r_followup = client.post("/api/rag/query", json={"query": "bekal kasaragod sea fort"})
        assert r_followup.status_code == 200
        assert r_followup.json()["results"][0]["id"] == "bekal"
    finally:
        app.dependency_overrides.clear()


def test_ollama_embedder_prefers_native_endpoint_and_parses_payloads():
    import httpx

    seen: list[tuple[str, dict]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode())
        seen.append((str(request.url), body))
        if str(request.url).endswith("/api/embed"):
            return httpx.Response(
                200,
                json={"model": "nomic-embed-text", "embeddings": [[0.3, 0.4], [0.1, 0.2]]},
            )
        return httpx.Response(
            200,
            json={
                "data": [
                    {"index": 1, "embedding": [0.1, 0.2]},
                    {"index": 0, "embedding": [0.3, 0.4]},
                ]
            },
        )

    client = httpx.Client(transport=httpx.MockTransport(handler))
    embedder = OllamaEmbedder(model="nomic-embed-text", http_client=client)
    vectors = embedder.embed(["alpha", "beta"])
    assert vectors == [[0.3, 0.4], [0.1, 0.2]]
    # The native /api/embed route was used, with the OpenAI route untouched.
    assert len(seen) == 1
    assert seen[0][0].endswith("/api/embed")
    assert seen[0][1]["model"] == "nomic-embed-text"
    assert seen[0][1]["input"] == ["alpha", "beta"]


def test_ollama_embedder_falls_back_to_openai_shape_when_native_fails():
    import httpx

    def handler(request: httpx.Request) -> httpx.Response:
        if str(request.url).endswith("/api/embed"):
            return httpx.Response(500, text="native route unavailable")
        return httpx.Response(
            200,
            json={
                "data": [
                    {"index": 1, "embedding": [0.1, 0.2]},
                    {"index": 0, "embedding": [0.3, 0.4]},
                ]
            },
        )

    client = httpx.Client(transport=httpx.MockTransport(handler))
    embedder = OllamaEmbedder(model="nomic-embed-text", http_client=client)
    assert embedder.embed(["alpha", "beta"]) == [[0.3, 0.4], [0.1, 0.2]]

    offline = OllamaEmbedder(
        model="nomic-embed-text",
        http_client=httpx.Client(
            transport=httpx.MockTransport(
                lambda request: httpx.Response(500, text="embedding model missing")
            )
        ),
    )
    assert offline.embed(["alpha"]) is None
