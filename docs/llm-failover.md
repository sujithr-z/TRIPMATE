# TripMate Multi-Provider AI Failover

TripMate uses **Amazon Bedrock** as its primary LLM provider and a locally running **Ollama** (`llama3.2:3b` via its OpenAI-compatible endpoint at `http://localhost:11434/v1`) as its automatic fallback—requiring zero frontend changes.

## Architecture

- `backend/app/integrations/llm/base.py` — Common `LLMProvider` interface, `NormalizedLLMResponse`, `NormalizedToolCall`, `FailureKind`, and `ProviderError`.
- `backend/app/integrations/llm/bedrock_adapter.py` — Preserves `BedrockClient` (`app/integrations/bedrock.py`).
- `backend/app/integrations/llm/ollama_adapter.py` — OpenAI-compatible HTTP client for the local Ollama server (`/chat/completions`, `/models` probe).
- `backend/app/integrations/llm/manager.py` — `ProviderManager` with retries, `CircuitBreaker`, recovery probes, and CloudWatch Embedded Metric Format (EMF) logs (`TripMate/LLM` namespace).
- `backend/app/rag/` — Lightweight local RAG (JSON store + NumPy cosine index, curated Kerala seeds in `app/rag/knowledge/`), whose retrieved context grounds `TripMateOrchestrator`'s system prompt.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `BEDROCK_ENABLED` | `true` | Set to `false` to skip Bedrock and route straight to Ollama. |
| `AWS_REGION` | `ap-south-2` | AWS region for Amazon Bedrock. |
| `BEDROCK_MODEL_ID` | `in.anthropic.claude-sonnet-5` | Bedrock inference profile or model ID. |
| `BEDROCK_TIMEOUT_SECONDS` | `15` | Timeout for Bedrock requests. |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434/v1` | Ollama's OpenAI-compatible base URL (IPv4 loopback avoids slow IPv6-first connects). |
| `OLLAMA_MODEL` | `llama3.2:3b` | Local fallback chat model (`ollama pull llama3.2:3b`). |
| `OLLAMA_TIMEOUT_SECONDS` | `300` | Timeout for Ollama chat requests (3B tool-call generation on CPU is slow and varies run to run). |
| `OLLAMA_API_KEY` | *(empty)* | Optional bearer token for a proxied Ollama endpoint. |
| `OLLAMA_EMBED_MODEL` | `nomic-embed-text` | Embedding model for local RAG (`ollama pull nomic-embed-text`). |
| `OLLAMA_EMBED_TIMEOUT_SECONDS` | `30` | Timeout for embedding calls before lexical fallback. |
| `RAG_ENABLED` | `true` | Toggle RAG context injection and `/api/rag` retrieval. |
| `RAG_TOP_K` | `3` | Number of knowledge chunks injected into the system prompt (kept small for local-model context limits). |
| `RAG_STORE_DIR` | `backend/app/rag/knowledge/.runtime` | Directory for ingested docs and the embedding cache. |

## Local setup

```bash
ollama serve
ollama pull llama3.2:3b
ollama pull nomic-embed-text   # optional; BM25 fallback covers offline runs
```

For trips longer than ~4 days, give the chat model more context headroom by
starting the server with `OLLAMA_CONTEXT_LENGTH=8192` (the default runner
context is 4096 tokens, which the tool schema plus three full plans can
approach).

When the embedding model is missing or Ollama is offline, `app/rag/retriever.py`
automatically scores queries with a pure-Python BM25 lexical index, so grounded
itineraries keep working with no native dependencies beyond NumPy.

## Deployment

The Ollama fallback and local RAG store are **local-runtime features**: Lambdas
cannot reach `localhost`, and Bedrock remains the only production LLM path. For
Lambda deploys, grant the execution role `bedrock:InvokeModel` /
`bedrock:Converse` scoped to the configured `BEDROCK_MODEL_ID`; keep external
API keys in AWS Secrets Manager and inject them as environment variables.
