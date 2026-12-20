# Design Document — Local AI Stack with RAG Failover (local-ai-rag-failover)

## Overview

TripMate generates itinerary plans through a provider chain — Amazon Bedrock first, a locally running Ollama server second — coordinated by `backend/app/integrations/llm/manager.py::ProviderManager`, with a local JSON-backed RAG pipeline (`backend/app/rag/*`) injecting verified Kerala facts into the generation prompt. The failover chain, circuit breaker, EMF metrics, hybrid retrieval, prompt grounding, output repair, and the AI_UNAVAILABLE contract are already implemented and covered by `backend/tests/test_failover.py`, `backend/tests/test_rag.py`, and `backend/tests/test_integrations_and_api.py`.

This design closes the remaining requirement gaps as buildable work:

1. **Local model selection policy** (Requirement 12): `OLLAMA_MODEL` defaults to `llama3.2:3b`; a new `OLLAMA_FALLBACK_MODEL` drives a retry-once-with-a-smaller-model policy inside the Ollama adapter for `TIMEOUT`/`INVALID_RESPONSE` failures; model-missing client errors name the exact pull command for the model in use.
2. **Bounded user-visible wait** (Requirement 12.3): a new `LOCAL_GENERATION_DEADLINE_SECONDS` policy (default 300) bounds the plans-or-AI_UNAVAILABLE wait at the API layer when Bedrock credentials are absent.
3. **Ollama server lifecycle visibility** (Requirement 13): `/health` reports Bedrock and Ollama availability without blocking longer than 5 seconds; AI_UNAVAILABLE hints name `ollama serve` and the pull command for the configured model.
4. **Frontend planner error surfacing** (Requirement 6): the planner's server function routes plan requests through the backend-owned contract when the backend is configured, and renders the backend hint as the visible assistant message while exposing the machine-readable reason.
5. **Purity and idempotence of coercion/repair** (Requirement 11.6): the create_itinerary coercion/repair pipeline is refactored into a pure, idempotent function and covered by property-based tests.
6. **Live smoke check** (Requirement 14.2): `backend/scripts/live_smoke.py` verifies the running stack end to end with Bedrock credentials optional.

Non-goals: managing the Ollama server process (operator-owned), changing the frontend database schema or Lovable-managed artifacts, adding an external vector store, or altering the Bedrock client itself.

## Architecture

The recommended component breakdown from the architecture selection step organizes the system into six cooperating components. Existing modules map onto them with small additions (marked **new** or **changed**).

```mermaid
flowchart TB
    subgraph Presentation["Presentation (frontend/)"]
        Plan["routes/plan.tsx<br/>trip.$tripId.tsx"]
        SrvFn["lib/trips.functions.ts<br/>(askTripMate)"]
        Srv["lib/trips.server.ts<br/>(runAssistant — changed)"]
    end

    subgraph InterfaceAdapters["InterfaceAdapters (backend/app/api, main.py)"]
        ChatAPI["api/chat.py (changed)"]
        ItinAPI["api/itinerary.py (changed)"]
        RagAPI["api/rag.py"]
        Health["main.py /health (changed)"]
        Support["api/support.py (new)<br/>AI_UNAVAILABLE mapper,<br/>bounded-wait wrapper"]
    end

    subgraph DomainOrchestrator["DomainOrchestrator (backend/app/agents)"]
        Orch["orchestrator.py<br/>extraction, grounded prompt,<br/>single reinforced retry"]
        Tool["tools/create_itinerary.py (changed)<br/>pure idempotent normalization"]
    end

    subgraph ProviderAccess["ProviderAccess (backend/app/integrations/llm)"]
        Mgr["manager.py<br/>ProviderManager, CircuitBreaker,<br/>EMF metrics"]
        Policy["policy.py (new)<br/>model + deadline policy"]
        Bedrock["bedrock_adapter.py"]
        Ollama["ollama_adapter.py (changed)<br/>route ladder + fallback model retry"]
    end

    subgraph RetrievalSubsystem["RetrievalSubsystem (backend/app/rag)"]
        Retr["retriever.py<br/>hybrid dense/lexical, cache reuse"]
        Emb["embeddings.py<br/>native /api/embed first"]
        Lex["lexical.py (BM25)"]
    end

    subgraph PersistenceBoundary["PersistenceBoundary (backend/app/rag/store.py)"]
        Store["RagStore<br/>seeds + runtime JSON +<br/>embedding cache"]
    end

    Plan --> SrvFn --> Srv
    Srv -- "POST /api/chat (TRIPMATE_BACKEND_URL set)" --> ChatAPI
    ChatAPI --> Orch
    ItinAPI --> Orch
    ChatAPI --> Support
    ItinAPI --> Support
    Health --> Policy
    Health --> Ollama
    RagAPI --> Retr
    Orch --> Mgr
    Orch --> Retr
    Orch --> Tool
    Mgr --> Bedrock
    Mgr --> Ollama
    Ollama --> Policy
    Retr --> Emb
    Retr --> Lex
    Retr --> Store
```

Information flow for one planner request:

```mermaid
sequenceDiagram
    participant U as Traveller (plan.tsx)
    participant F as runAssistant (trips.server.ts)
    participant A as Chat API (InterfaceAdapters)
    participant O as Orchestrator (Domain)
    participant M as ProviderManager
    participant B as Bedrock Adapter
    participant L as Ollama Adapter
    participant R as RagRetriever
    U->>F: message
    F->>A: POST /api/chat (when TRIPMATE_BACKEND_URL set)
    A->>A: bounded wait (LOCAL_GENERATION_DEADLINE_SECONDS, Bedrock creds absent)
    A->>O: handle_chat
    O->>R: retrieve(query)
    R-->>O: chunks (embedding|lexical) or []
    O->>M: generate(messages, grounded prompt, tools)
    M->>B: converse (primary, breaker closed)
    B-->>M: response | ProviderError
    M->>L: failover (eligible kinds, retries exhausted)
    L->>L: route ladder (native /api/chat → /v1/chat/completions) × model ladder (OLLAMA_MODEL → OLLAMA_FALLBACK_MODEL, retry once)
    L-->>M: response | ProviderError
    M-->>O: NormalizedLLMResponse | ProviderError
    O->>O: create_itinerary coercion/repair (+ one reinforced retry)
    O-->>A: plans | ProviderError
    alt plans
        A-->>F: ChatResponse(status="ready", plans)
        F->>F: persist trip row (supabaseAdmin), map to Trip
        F-->>U: {kind:"trip", reply, trip}
    else unavailable
        A-->>F: 502 AI_UNAVAILABLE {reason, message, hint}
        F-->>U: {kind:"error", message: hint, reason}
    end
```

Key architectural decisions and rationale:

- **Deadline enforcement at the InterfaceAdapters layer, policy in ProviderAccess.** The deadline is a user-visible wait contract, so the routers own enforcement (a shared `app/api/support.py` helper used by both `chat.py` and `itinerary.py`), while the deadline/model policy values live in `app/integrations/llm/policy.py` next to the adapters that also consume them (probe timeouts, model names). This keeps policy in one place without teaching the orchestrator about HTTP concerns.
- **Model ladder inside the Ollama adapter, not the manager.** Requirement 12.2 is a property of the local provider (a smaller model compensates for a slow or sloppy big model), and keeping it in `OllamaAdapter` leaves the ProviderManager responsible only for cross-provider routing, retries, breaker, and metrics. The adapter's request-attempt loop becomes `for model in models: for route in routes: attempt`.
- **The RagStore remains the only filesystem component.** Seeds, ingested documents, and the embedding cache stay under `RAG_STORE_DIR` (default `backend/app/rag/knowledge/.runtime`). No new persistence is introduced; the deadline and health features are stateless.
- **Backend-owned contract for planner errors.** The frontend renders AI_UNAVAILABLE hints only from structured fields returned by the TripMate backend (`message`, `reason`, `hint`); it never parses network error text into user advice. The Lovable gateway path remains the default when the backend is not configured, respecting `frontend/AGENTS.md`'s Lovable-managed boundaries (database, secrets, gateway) — the backend route is additive and server-side only.

## Components and Interfaces

### InterfaceAdapters (backend/app/api, backend/app/main.py)

- `app/api/support.py` **(new)** — shared request-boundary helpers:
  - `ai_unavailable_body(exc: ProviderError | str) -> dict` builds the 502 JSON body. `reason` is `f"{exc.provider}:{exc.kind.value}"`; deadline timeouts raise `ProviderError("local_generation", FailureKind.TIMEOUT, ...)`, so the reason format `<provider>:<failure_kind>` holds for every 502. The `hint` is produced by `local_setup_hint()` in `app/integrations/llm/policy.py` so the pull command always names the configured model (Requirement 13.2).
  - `run_generation_bounded(fn: Callable[[], T], policy: LocalGenerationPolicy) -> T` runs `fn` in a worker thread when Bedrock credentials are absent and enforces `deadline_seconds` via `concurrent.futures` future result timeout; when credentials are present it runs `fn` inline (Bedrock and Ollama per-request timeouts already bound that path). On expiry it raises the `local_generation:timeout` ProviderError.
- `app/api/chat.py` **(changed)** — `chat()` calls `run_generation_bounded(lambda: orchestrator.handle_chat(...))` and maps `ProviderError` through `ai_unavailable_body`, removing the duplicated hint literals.
- `app/api/itinerary.py` **(changed)** — same treatment for `generate_itinerary()`; the 400 INVALID_REQUEST path for missing fields is unchanged.
- `app/api/rag.py` — unchanged contracts (`POST /api/rag/query`, `POST /api/rag/ingest`). One internal change: ingestion drops cached vectors via the new retriever method instead of touching `retriever._embeddings`.
- `app/main.py` `/health` **(changed)** — returns:

  ```json
  {"status": "ok", "providers": {"bedrock": false, "ollama": true}}
  ```

  Bedrock availability comes from `LocalGenerationPolicy.bedrock_credentials_present()` (pure environment inspection — no network call when credentials are absent or `BEDROCK_ENABLED` is false). Ollama availability comes from `OllamaAdapter.probe(timeout_seconds=2.0)`. The two checks run concurrently on threads with an overall 5-second budget, so the response always completes well under 5 seconds even when Ollama is unreachable (the probe's own connect timeout bounds the wait).

### DomainOrchestrator (backend/app/agents)

- `orchestrator.py` — unchanged behaviour: deterministic field extraction, grounded system prompt, single reinforced retry, ProviderError(INVALID_RESPONSE) on total failure. It gains no knowledge of deadlines, HTTP, or hint strings.
- `tools/create_itinerary.py` **(changed)** — coercion/repair is refactored for purity and idempotence:
  - new module-level pure function `normalize_plans(raw_plans: Any, expected_days: int | None) -> list[dict[str, Any]]` = `_coerce_plans` followed by `_repair_plans`; no TripRequest, no I/O, no mutation of input arguments (copy inputs before repair).
  - `create_itinerary(args, trip_request)` becomes a thin wrapper: `coerced["plans"] = normalize_plans(args.get("plans"), trip_request.duration_days)` then `CreateItineraryArgs.model_validate(...)`.
  - `_coerce_plans`, `_loads_maybe_repaired`, `_inline_balance`, `_complete_balanced`, `_repair_plans` keep their current logic; the refactor only removes the trip-request dependency from the pipeline so `normalize_plans(normalize_plans(x)) == normalize_plans(x)` is well-defined (Requirement 11.6).

### ProviderAccess (backend/app/integrations/llm)

- `policy.py` **(new)** — `LocalGenerationPolicy`:
  - `models() -> list[str]`: `[OLLAMA_MODEL or "llama3.2:3b"]` plus `[OLLAMA_FALLBACK_MODEL]` when set and distinct (Requirement 12.1, 12.2).
  - `deadline_seconds` from `LOCAL_GENERATION_DEADLINE_SECONDS`, default 300 (Requirement 12.3).
  - `bedrock_credentials_present() -> bool`: false when `BEDROCK_ENABLED` is false; otherwise true iff `AWS_ACCESS_KEY_ID` + `AWS_SECRET_ACCESS_KEY`, or `AWS_PROFILE`, or `AWS_CONTAINER_CREDENTIALS_RELATIVE_URI`/`AWS_WEB_IDENTITY_TOKEN_FILE` indicate credentials. Pure environment inspection, no network.
  - `local_setup_hint() -> str`: renders the operator hint with the configured model names: start with `ollama serve`, pull `ollama pull {OLLAMA_MODEL or llama3.2:3b}`, or configure AWS credentials for Bedrock.
- `ollama_adapter.py` **(changed)**:
  - constructor takes `fallback_model: str | None` (env `OLLAMA_FALLBACK_MODEL`); request attempts iterate `for model in policy models × routes`.
  - the fallback-model pass runs **once** and only when the default-model pass ended with a `TIMEOUT` or `INVALID_RESPONSE` ProviderError and a distinct fallback model is configured (Requirement 12.2). `SERVICE_ERROR` (server unreachable) and auth/throttling kinds do not trigger the model retry.
  - payloads always carry the configured context window: native `/api/chat` payloads keep `options.num_ctx`; OpenAI-route payloads also include `num_ctx` at the payload root so every generation payload carries the configured window (Requirement 3.4). Contingency: if a strict Ollama build rejects the extra field in live smoke, switch tool-free generations to the native route as documented in the smoke checklist.
  - `_classify_status` client-error branch (4xx other than 401/403/429) raises `INVALID_RESPONSE` whose message contains `ollama pull {model}` for the model used in that attempt, covering both default and fallback models (Requirements 3.6, 12.4).
  - `probe(timeout_seconds: float = 2.0)` gains an explicit timeout parameter; it still targets `{base_url}/models` and still reports availability by HTTP status (Requirement 3.7).
- `manager.py` **(changed, minor)** — the default fallback adapter timeout reads `OLLAMA_TIMEOUT_SECONDS` with default **300** (today the manager passes default `"60"`, contradicting Requirement 3.4); routing, retries, breaker, probe, and EMF emission are unchanged.
- `bedrock_adapter.py`, `base.py` — unchanged.

### RetrievalSubsystem (backend/app/rag)

- `retriever.py` **(changed, minor)** — add public `drop_cached_embeddings(ids: Iterable[str]) -> None`, which removes the ids from the in-memory cache and persists the cache through the store; `api/rag.py` ingestion calls it instead of reaching into `_embeddings`. Mode selection, sticky offline flag, and cache reuse stay as implemented (dense-first, lexical fallback, embeddings persisted keyed by document id).
- `embeddings.py`, `lexical.py` — unchanged (native `/api/embed` before `/v1/embeddings`, return `None` on failure; pure BM25).

### PersistenceBoundary (backend/app/rag/store.py)

- unchanged interface (`documents`, `add_documents`, `load_embedding_cache`, `save_embedding_cache`); remains the only component that reads/writes the filesystem (`knowledge/*.json` seeds, runtime `ingested_docs.json`, runtime `embeddings.json` under `RAG_STORE_DIR`, default `backend/app/rag/knowledge/.runtime`).

### Presentation (frontend/)

Changes stay inside the project-owned files named by `frontend/AGENTS.md` (server functions, shared trip logic, routes); nothing inside the Lovable-managed block is touched — no schema/migration edits, no generated-file edits, no secrets in browser code, and the Lovable gateway remains the default model path.

- `lib/trips.server.ts` **(changed)**:
  - `AssistantResult` error variant gains `reason?: string` (machine-readable, sourced only from the backend contract).
  - `runAssistant` gains a backend path used when `TRIPMATE_BACKEND_URL` is set: POST `{base}/api/chat` with `{message, trip_request}`. Mapping: `status="needs_info"` → `{kind:"answer", reply: follow_up_question}`; `status="ready"` → convert backend `plans` to the frontend `TripPlan` via a new `backendPlansToTrip(...)` mapper (title/summary from the plan; each day → `day` sequence number, `city` = `place_name`, `headline`/`lat`/`lng` from the day card, with minimal schema-valid defaults for `places`, `schedule`, `stay`, `tips`), validate through the existing `planSchema`, then persist through the existing `supabaseAdmin` insert/update path; HTTP 502 with `code:"AI_UNAVAILABLE"` → `{kind:"error", message: body.hint, reason: body.reason}`. Backend/network failures other than the AI_UNAVAILABLE contract fall back to the existing Lovable gateway path, so enabling the backend never removes the planner's fallback.
- `routes/plan.tsx` **(changed)** — the bear message type gains `reason?: string`; an error result renders `result.message` (the backend hint) in the bubble with the existing `failed` styling, stores `result.reason` on the message for machine-readable consumption (debugging/telemetry hooks), and leaves `AskBar` enabled so the traveller can retry once the local stack is fixed.
- `routes/trip.$tripId.tsx` — the edit path already renders failed assistant turns through its note surface; it reuses the same `{message, reason}` error variant without new layout work.

## Data Models

Existing backend models are unchanged: `FailureKind`, `ProviderError`, `NormalizedToolCall`, `NormalizedLLMResponse` (`app/integrations/llm/base.py`); `TripRequest`, `DayCard`, `ItineraryPlan`, `ChatRequest`, `ChatResponse` (`app/schemas.py`); `RagDocument`, `RetrievedChunk` (`app/rag`).

**AI_UNAVAILABLE response body** (both routers, one builder):

```json
{
  "status": "error",
  "code": "AI_UNAVAILABLE",
  "message": "Oops, my travel compass got stuck! Want to give it another try?",
  "reason": "ollama:service_error",
  "hint": "TripMate AI is offline right now. Start Ollama with `ollama serve`, run `ollama pull llama3.2:3b`, or configure AWS credentials for Bedrock, then try again."
}
```

`reason` is always `<provider>:<failure_kind>`; the deadline path contributes `local_generation:timeout`. `hint` is rendered from `LocalGenerationPolicy.local_setup_hint()` so the pull command tracks `OLLAMA_MODEL`.

**/health response body**: `{"status": "ok", "providers": {"bedrock": bool, "ollama": bool}}`.

**RAG API bodies**: unchanged — query `{query, top_k?}`, response `{query, mode, results:[{id,title,text,metadata,score}]}`; ingest `{documents:[{id,title,text,metadata}]}`, response `{ingested, total_documents}`; 500 body `{status, code:"RAG_UNAVAILABLE", message}`.

**Frontend `AssistantResult`**: error variant becomes `{kind:"error"; message: string; reason?: string}`; trip/answer variants unchanged.

**Environment variables** (documented in `backend/.env.example`; new rows marked):

| Variable | Default | Consumed by | Purpose |
| --- | --- | --- | --- |
| `BEDROCK_ENABLED` | `true` | ProviderManager, policy | Routes generation straight to Ollama when false |
| `BEDROCK_TIMEOUT_SECONDS` | `15` | Bedrock adapter | Primary read timeout |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434/v1` | Ollama adapter + embedder | Loopback base URL |
| `OLLAMA_MODEL` | `llama3.2:3b` | Ollama adapter, hint | Default local generation model |
| `OLLAMA_FALLBACK_MODEL` **(new)** | unset (e.g. `llama3.2:1b`) | Ollama adapter | Retry-once model for TIMEOUT/INVALID_RESPONSE |
| `OLLAMA_TIMEOUT_SECONDS` | `300` | Ollama adapter and manager default | Read timeout for every request |
| `OLLAMA_NUM_CTX` | `8192` | Ollama adapter | Context window on every generation payload |
| `LOCAL_GENERATION_DEADLINE_SECONDS` **(new)** | `300` | API bounded-wait helper | Plans-or-AI_UNAVAILABLE bound when Bedrock creds absent |
| `RAG_ENABLED` / `RAG_TOP_K` / `RAG_STORE_DIR` | `true` / `3` / `backend/app/rag/knowledge/.runtime` | retriever/store | Retrieval toggle, chunk count, runtime dir |
| `OLLAMA_EMBED_MODEL` / `OLLAMA_EMBED_TIMEOUT_SECONDS` | `nomic-embed-text` / `30` | OllamaEmbedder | Dense embedding source |
| `TRIPMATE_BACKEND_URL` **(new, frontend server env)** | unset | `trips.server.ts` | Route planner requests through the TripMate backend contract |

**EMF metric record** (unchanged shape): `{event, provider, latency_ms?, <event>:1, _aws:{CloudWatchMetrics:[{Namespace:"TripMate/LLM", Dimensions:[["provider"]], ...}]}}`.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The property-based tests use the `hypothesis` library (added to `backend/requirements.txt`), configured with at least 100 examples per property, stub providers, scripted embedders, `httpx.MockTransport`, and `tmp_path` stores — no network access. After the property reflection below, redundant candidates (retry-attempt counting versus routing outcome, salvage covered by normalization, endpoint-ordering kept as examples) were merged or left as example-based tests.

### Property 1: Provider-chain routing contract

*For any* generated provider behaviour script (failure kinds, per-attempt outcomes, `max_retries` values), the ProviderManager either returns the primary's normalized response without invoking the fallback, or completes the request on the fallback after at most `max_retries + 1` primary attempts, or raises the last failover-eligible ProviderError — and a `USER_VALIDATION` error from the primary always propagates with zero fallback invocations.

**Validates: Requirements 1.1, 1.2, 1.3, 1.5**

### Property 2: Circuit-breaker state machine and single recovery probe

*For any* generated sequence of provider outcomes and elapsed monotonic times, the Bedrock adapter is bypassed exactly while the breaker is open (threshold consecutive failover-eligible failures plus cooldown), at most one probe is issued per generate call once the cooldown has expired, a successful probe restores the primary for the current request, and a failed probe reopens the cooldown while the request still completes on the fallback.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

### Property 3: Ollama route ladder terminates on the first usable response

*For any* generation request and generated per-route outcomes, tool-carrying attempts hit the native `/api/chat` endpoint before the `/v1/chat/completions` endpoint, tool-free attempts use only the OpenAI-compatible route, and the adapter stops at the first route returning a usable response or tool call.

**Validates: Requirements 3.1, 3.2**

### Property 4: Timeout and context window applied to every Ollama request

*For any* configured `OLLAMA_TIMEOUT_SECONDS` and `OLLAMA_NUM_CTX` values, every outbound generation request carries the configured read timeout and every generation payload — native and OpenAI-route alike — carries the configured context window.

**Validates: Requirements 3.3, 3.4**

### Property 5: Prose-embedded plans are salvaged into a tool call

*For any* valid plans array serialized into generated prose, code fences, or plain text surrounding it, the Ollama adapter synthesizes a `create_itinerary` tool call whose `plans` argument parses back to the embedded array.

**Validates: Requirements 3.5**

### Property 6: AI_UNAVAILABLE reason mapping

*For any* ProviderError raised during a chat or itinerary request, with any provider name and failure kind, both APIs return HTTP 502 with code `AI_UNAVAILABLE` and `reason` equal to `<provider>:<failure_kind>`, and the hint names `ollama serve`, the pull command for the configured model, and the AWS credentials alternative.

**Validates: Requirements 5.1, 5.2, 13.2**

### Property 7: RagStore load, dedupe, and persistence round trip

*For any* generated mix of valid and malformed seed documents and ingested documents with duplicate ids, the store exposes exactly the valid unique ids (malformed entries skipped), `add_documents` returns exactly the count of unseen ids, re-ingesting the same ids adds nothing, and documents persisted to the runtime directory reload equal from a fresh store instance.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4**

### Property 8: Retrieval mode selection, sticky lexical fallback, and cache reuse

*For any* query and scripted embedder behaviour: retrieval reports mode `embedding` exactly when the embedder returned vectors for both documents and the query, otherwise mode `lexical` with the same top-k result shape; once the embedder returns `None`, every subsequent retrieval on that instance is lexical without further embedder calls; and across retrievals over an unchanged store, the embedder is called only for queries because document vectors are served from the persisted embedding cache.

**Validates: Requirements 8.1, 8.2, 8.3, 8.5, 8.6**

### Property 9: Grounded prompt block bounds

*For any* retrieved chunk list (including counts exceeding top_k and texts longer than 600 characters), the constructed system prompt contains at most `RAG_TOP_K` chunk lines and every injected document text is at most 600 characters; and whenever retrieval raises or returns zero chunks, generation proceeds with a system prompt containing no verified-knowledge block.

**Validates: Requirements 9.1, 9.2, 9.3**

### Property 10: Orchestrator retries exactly once with reinforcement

*For any* generated first-attempt failure shape (missing tool call, prose response, or invalid itinerary payload), the orchestrator issues exactly two provider-manager generations, the second carrying the reinforced create_itinerary instruction, and when the reinforced attempt also yields no valid payload the orchestrator raises a ProviderError with kind `INVALID_RESPONSE` for conversion into the AI_UNAVAILABLE response.

**Validates: Requirements 11.1, 11.2**

### Property 11: Payload normalization contract

*For any* payload accepted by coercion and repair — including stringified or double-stringified plans JSON, code fences, surrounding prose, quote-wrapped arrays, unbalanced or truncated brackets, and missing plan/day fields — the create_itinerary tool returns exactly 3 validated ItineraryPlan objects, each plan carrying exactly `duration_days` day entries numbered sequentially from 1 with default values filled for missing fields.

**Validates: Requirements 11.3, 11.4, 11.5, 11.6**

### Property 12: Coercion and repair idempotence

*For any* accepted payload, applying coercion and repair twice produces the same normalized plans as applying coercion and repair once.

**Validates: Requirements 11.6**

### Property 13: Fallback-model retry-once policy

*For any* generation attempt outcome on the default local model and any configured fallback model, the Ollama adapter retries the failed generation exactly once with the fallback model payload when the default-model pass failed with kind `TIMEOUT` or `INVALID_RESPONSE`, and issues no fallback-model request for other failure kinds or when no distinct fallback model is configured; a client-error failure names the pull command for the model whose attempt failed.

**Validates: Requirements 3.6, 12.1, 12.2, 12.4**

### Property 14: Bounded plans-or-AI_UNAVAILABLE wait

*For any* deadline value and stubbed generation latency, when Bedrock credentials are absent the chat and itinerary endpoints return either itinerary plans or an AI_UNAVAILABLE response (reason `local_generation:timeout`) within the configured `LOCAL_GENERATION_DEADLINE_SECONDS` plus a small scheduling allowance.

**Validates: Requirements 12.3**

Example-based tests (not properties) cover: `BEDROCK_ENABLED=false` direct Ollama routing (1.4); EMF envelope emission per decision (4.1); `/health` shape, availability flags, and sub-5-second response (13.3); RAG API boundary validation (`top_k` 0/1/10/11, empty query, 0/1/100/101 documents), the `RAG_UNAVAILABLE` 500 path, ingest dedupe plus cached-vector invalidation, and router registration (10.1–10.4); embedder endpoint ordering and offline `None` returns (8.4); `RAG_ENABLED=false` empty retrieval (8.7); frontend hint rendering with retryable chat surface (6.1, 6.2); and the live smoke script (14.2).

## Error Handling

| Failure source | Classification | Handling |
| --- | --- | --- |
| Bedrock timeout / throttling / auth / service error | `TIMEOUT`, `THROTTLING`, `AUTH_OR_ACCESS`, `SERVICE_ERROR` | Manager retries the provider up to `max_retries + 1` attempts, records breaker failures, then fails over to Ollama; auth failures open the breaker immediately |
| Bedrock user-input rejection | `USER_VALIDATION` | Propagated to the API layer without failover |
| Ollama request timeout (default model) | `TIMEOUT` | Route ladder continues; then one fallback-model retry; then ProviderError surfaces |
| Ollama unusable/missing tool call or malformed body | `INVALID_RESPONSE` | Tool-call salvage from prose, then next route, then one fallback-model retry; orchestrator's reinforced retry; finally AI_UNAVAILABLE |
| Ollama server unreachable | `SERVICE_ERROR` | No model retry (server, not model); ProviderError surfaces as AI_UNAVAILABLE whose hint names `ollama serve` |
| Ollama client error (e.g. model not pulled) | `INVALID_RESPONSE` | Message names `ollama pull <model>` for the model in use; surfaced through the hint |
| Local generation exceeds deadline (Bedrock creds absent) | `ProviderError("local_generation", TIMEOUT)` | Worker-thread wait abandoned; AI_UNAVAILABLE with reason `local_generation:timeout`; request thread never blocks past the deadline |
| Retrieval raises or returns nothing | — | Orchestrator proceeds without the verified-knowledge block |
| Embeddings unavailable | `None` return | Retriever switches to lexical BM25 for the instance lifetime |
| RagStore unreadable seed/runtime file or failed write | logged warning | Store skips the file/document or continues without persistence; retrieval still serves from memory |
| `/api/rag/query` unexpected exception | HTTP 500 | `RAG_UNAVAILABLE` JSON body |
| Backend planner call fails (non-502) in frontend | — | Server function falls back to the Lovable gateway path; contract 502 maps to the error variant with hint and reason |
| Frontend network/parse failure | — | Existing friendly failure bubble with failed styling; chat surface stays retryable |

## Testing Strategy

**Dual approach.** Example-based unit/integration tests pin concrete contracts, boundaries, and wiring; property-based tests (hypothesis, `max_examples >= 100`) verify the universal properties listed above. Property tests are pure-Python/pure-logic tests using stub providers, scripted embedders, `httpx.MockTransport`, `tmp_path` stores, and FastAPI dependency overrides — the suite runs fully offline.

- **Backend property tests** — new module `backend/tests/test_properties_local_ai.py` holding Properties 1–14, each test headed with a comment in the tag format `Feature: local-ai-rag-failover, Property {number}: {property text}`. Generators cover failure kinds, provider scripts, breaker event sequences, payload-wrapping mutations (stringification depth, fences, prose, quote-wrapped arrays, truncation points), malformed seed mixes, duplicate ids, and chunk lists with long texts. Property 14 uses generated deadlines below one second against sleeping stub orchestrators so the timing assertion is fast and deterministic.
- **Backend example tests** — extend `backend/tests/test_failover.py` and `backend/tests/test_rag.py` with: disabled-Bedrock routing (1.4); EMF envelope assertions per decision event via captured logger output (4.1); AI_UNAVAILABLE hint substrings including the dynamic pull command (5.2, 13.2); `/health` shape, stubbed bedrock/ollama availability, and a wall-clock assertion under 5 seconds (13.3); route/timeout/num_ctx payload assertions including the OpenAI-route context field and the manager's 300-second default (3.3, 3.4); model-missing 4xx messages naming `ollama pull` for default and fallback models (3.6, 12.4); probe endpoint and timeout behaviour (3.7); RAG API boundary values, `RAG_UNAVAILABLE` path, ingest dedupe with cached-vector invalidation through the new public retriever method (10.1–10.4); and orchestrator reinforced-retry prompt content checks.
- **Frontend tests** — vitest (`npm run test`, single-run) additions under `frontend/src/test/`: a planner test stubbing `askTripMate` resolution with an error result carrying `message` (backend hint) and `reason`, asserting the hint renders as the bear bubble with failed styling, the reason is retained machine-readably on the message state, and the ask bar re-enables after settling (6.1, 6.2).
- **Live smoke check (manual, not CI)** — new `backend/scripts/live_smoke.py`: argument `--base-url` (default `http://127.0.0.1:8000`). Steps, each asserted and reported: (1) `GET /health` returns `status: "ok"` with provider flags; (2) `POST /api/chat` with an incomplete trip request returns `status: "needs_info"`; (3) `POST /api/rag/query` returns a `mode` of `embedding` or `lexical` with results; (4) `POST /api/itinerary/generate` with a complete request returns exactly 3 plans whose day counts equal `duration_days`. The script never starts or stops the Ollama server (operator-owned) and exits non-zero with a per-step report on failure. Usage: run `uvicorn app.main:app --port 8000` manually from `backend/` with `ollama serve` running, then `python scripts/live_smoke.py`; the existing ad-hoc debug scripts (`backend/_dbg_live.py` etc.) remain scratch tools and are not part of the contract.
- **Dependencies** — add `hypothesis>=6.0` to `backend/requirements.txt`; no other runtime dependency changes. Run the suite with `pytest backend/tests` (single execution; no watch mode).
