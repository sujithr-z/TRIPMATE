# Requirements Document

## Introduction

TripMate is a Kerala travel planner with a FastAPI backend (backend/app) and a TanStack/Next-style frontend (frontend/). This feature replaces the removed Hugging Face fallback with a fully local AI stack plus grounded retrieval. The TripMate Backend generates itinerary plans through a provider chain: Amazon Bedrock as the primary provider and a locally running Ollama Server as the fallback provider. A lightweight local RAG pipeline supplies verified Kerala knowledge to the generation prompt. Because generation frequently runs on a small local model (llama3.2:3b on a CPU/GPU mix), the feature also hardens the parsing and repair of local-model output, and defines a model-selection and bounded-wait policy for the cases where local generation is slow or the Bedrock credentials are absent. This document captures both the already-implemented behavior and the open gaps (model selection policy, bounded user-visible wait, Ollama server lifecycle visibility, and embeddings-optional retrieval) as testable requirements.

## Glossary

- **TripMate Backend**: The FastAPI application defined by backend/app/main.py, including its API routers and Lambda handler.
- **Provider Chain**: The ordered generation path Bedrock Adapter first, Ollama Adapter second, coordinated by the ProviderManager.
- **ProviderManager**: The class backend/app/integrations/llm/manager.py that selects the primary or fallback provider per request, applies retries, and consults the Circuit Breaker.
- **Circuit Breaker**: The class backend/app/integrations/llm/manager.py::CircuitBreaker that suppresses the Bedrock Adapter for a cooldown after repeated failures and admits a recovery probe afterwards.
- **Bedrock Adapter**: The primary provider backend/app/integrations/llm/bedrock_adapter.py wrapping Amazon Bedrock.
- **Ollama Adapter**: The fallback provider backend/app/integrations/llm/ollama_adapter.py talking to the locally running Ollama Server.
- **Ollama Server**: A locally running Ollama process managed outside the TripMate Backend, exposing the Native Ollama API and the OpenAI-Compatible Route on the loopback address.
- **Native Ollama API**: Ollama endpoints such as /api/chat and /api/embed addressed at http://127.0.0.1:11434 without the /v1 suffix.
- **OpenAI-Compatible Route**: Ollama endpoints under /v1 such as /v1/chat/completions and /v1/embeddings.
- **FailureKind**: The classification enum carried by a ProviderError (TIMEOUT, THROTTLING, AUTH_OR_ACCESS, SERVICE_ERROR, INVALID_RESPONSE, USER_VALIDATION).
- **ProviderError**: The provider failure exception carrying provider name and FailureKind, consumed by the API layer to produce the AI_UNAVAILABLE response.
- **EMF Metric**: A structured log line in CloudWatch Embedded Metric Format emitted by the ProviderManager under the namespace TripMate/LLM with the provider name as a dimension.
- **AI_UNAVAILABLE Response**: The HTTP 502 JSON body with fields code "AI_UNAVAILABLE", reason "<provider>:<failure_kind>", message, and hint returned when generation cannot be served.
- **RAG Pipeline**: The local retrieval modules under backend/app/rag (store, embeddings, lexical, retriever).
- **RagStore**: backend/app/rag/store.py, the JSON document store that loads Knowledge Seeds and persists ingested documents plus the Embedding Cache.
- **Knowledge Seeds**: The curated Kerala documents in backend/app/rag/knowledge/*.json (kerala.json holds approximately 16 documents with WGS84 coordinates in metadata).
- **RagRetriever**: backend/app/rag/retriever.py, the hybrid retriever that ranks documents densely or lexically and returns RetrievedChunk objects.
- **Dense Retrieval**: Ranking of documents by cosine similarity over vectors produced by the OllamaEmbedder, reported with mode "embedding".
- **Lexical Retrieval**: The pure-Python BM25 ranking in backend/app/rag/lexical.py, reported with mode "lexical".
- **OllamaEmbedder**: backend/app/rag/embeddings.py, the dense embedder that calls the Ollama Server embedding endpoints and returns None instead of raising when embeddings are unavailable.
- **Embedding Cache**: The persisted JSON mapping of document id to embedding vector stored under the RAG runtime directory (default backend/app/rag/knowledge/.runtime).
- **Orchestrator**: backend/app/agents/orchestrator.py::TripMateOrchestrator, which extracts TripRequest fields, builds the grounded system prompt, drives the Provider Chain, and validates the create_itinerary tool call.
- **create_itinerary Tool**: backend/app/agents/tools/create_itinerary.py, which coerces, repairs, and validates the plans payload into ItineraryPlan objects.
- **ItineraryPlan**: A validated plan object from backend/app/schemas.py containing id, title, summary, and a days list.
- **TripRequest**: The trip parameters (destination, duration_days or start_date/end_date, budget, currency, travel_style) consumed by the Orchestrator.
- **Chat API / Itinerary API**: backend/app/api/chat.py and backend/app/api/itinerary.py, the endpoints that surface the AI_UNAVAILABLE Response.
- **Rag API**: backend/app/api/rag.py exposing POST /api/rag/query and POST /api/rag/ingest.
- **Frontend Planner**: The frontend chat surface built on askTripMate in frontend/src/lib/trips.functions.ts and the routes frontend/src/routes/plan.tsx and frontend/src/routes/trip.$tripId.tsx.
- **needs_info**: The chat response status returned when the TripRequest still misses required fields.
- **Test Suite**: backend/tests/test_failover.py and backend/tests/test_rag.py.
- **Live Smoke Check**: A scripted check executed against a running TripMate Backend with an Ollama Server available and Bedrock credentials optional.

## Requirements

### Requirement 1: Provider Chain Failover

**User Story:** As a traveller, I want itinerary generation to continue when the cloud provider fails, so that planning is never blocked by a single provider outage.

#### Acceptance Criteria

1. WHEN the Bedrock Adapter raises a ProviderError with FailureKind TIMEOUT, THROTTLING, AUTH_OR_ACCESS, or SERVICE_ERROR, THE ProviderManager SHALL complete the same generation request on the Ollama Adapter.
2. WHEN the Bedrock Adapter raises a ProviderError with FailureKind USER_VALIDATION, THE ProviderManager SHALL propagate that ProviderError to the caller without invoking the Ollama Adapter.
3. WHEN the Bedrock Adapter returns a normalized response, THE ProviderManager SHALL return that response without invoking the Ollama Adapter.
4. WHERE the environment variable BEDROCK_ENABLED evaluates to false, THE ProviderManager SHALL route generation directly to the Ollama Adapter.
5. WHERE a provider attempt fails with a failover-eligible ProviderError and fewer than max_retries retries plus one attempts have been made on that provider, THE ProviderManager SHALL retry the same provider before moving to the other provider.

### Requirement 2: Circuit Breaker and Recovery Probe

**User Story:** As a backend operator, I want a failing primary provider to be suppressed temporarily and revalidated cheaply, so that recovery happens without hammering Bedrock with doomed requests.

#### Acceptance Criteria

1. WHEN the Bedrock Adapter accumulates two consecutive failover-eligible failures, THE Circuit Breaker SHALL open for a cooldown of 60 seconds, and THE ProviderManager SHALL route generation to the Ollama Adapter for the duration of the cooldown.
2. WHILE the Circuit Breaker cooldown has expired and the Circuit Breaker has previously opened, THE ProviderManager SHALL probe the Bedrock Adapter exactly once before restoring the Bedrock Adapter as the primary provider.
3. WHEN the recovery probe of the Bedrock Adapter succeeds, THE ProviderManager SHALL reset the Circuit Breaker and route the current generation to the Bedrock Adapter.
4. WHEN the recovery probe of the Bedrock Adapter fails, THE ProviderManager SHALL route the current generation to the Ollama Adapter and reopen the Circuit Breaker for another cooldown window.

### Requirement 3: Local Ollama Adapter Routing and Timeouts

**User Story:** As a backend operator, I want the local fallback provider to use the Ollama endpoints that work reliably for tool calling on the installed Ollama build, so that fallback generation succeeds despite OpenAI shim quirks.

#### Acceptance Criteria

1. WHEN generation includes tool schemas, THE Ollama Adapter SHALL attempt the Native Ollama API /api/chat endpoint first and the OpenAI-Compatible Route /v1/chat/completions endpoint second.
2. WHEN generation includes no tool schemas, THE Ollama Adapter SHALL use the OpenAI-Compatible Route /v1/chat/completions endpoint.
3. THE Ollama Adapter SHALL address the Ollama Server at the loopback base URL configured by OLLAMA_BASE_URL with default http://127.0.0.1:11434/v1.
4. WHERE OLLAMA_TIMEOUT_SECONDS (default 300) and OLLAMA_NUM_CTX (default 8192) are configured, THE Ollama Adapter SHALL apply the configured read timeout to every request and the configured context window to every generation payload.
5. WHEN the Native Ollama API response for a tool-carrying generation parses but contains no tool call, THE Ollama Adapter SHALL salvage a JSON plans array found in the response text into a create_itinerary tool call before attempting the next route.
6. WHEN the Ollama Server returns an HTTP client-error status for a generation request, THE Ollama Adapter SHALL raise a ProviderError with FailureKind INVALID_RESPONSE whose message names the requirement that the configured model must be pulled locally.
7. WHEN the Ollama Adapter is probed, THE Ollama Adapter SHALL report availability based on the HTTP status of the /v1/models endpoint of the OpenAI-Compatible Route.

### Requirement 4: Provider Observability

**User Story:** As a backend operator, I want structured metrics for every provider decision, so that failover behaviour is diagnosable in CloudWatch without extra instrumentation.

#### Acceptance Criteria

1. WHEN the ProviderManager selects a provider, records a provider success, records a provider failure, performs a fallback, opens the Circuit Breaker, or completes a probe, THE ProviderManager SHALL emit one EMF Metric log line whose event name identifies the outcome, whose provider dimension names the provider, and whose latency field reports response latency in milliseconds whenever a response is available.

### Requirement 5: AI Unavailability Contract

**User Story:** As a traveller, I want a clear, actionable message when no AI provider can serve my request, so that I can fix the local setup and retry.

#### Acceptance Criteria

1. WHEN the Orchestrator raises a ProviderError during a chat or itinerary request, THE Chat API and Itinerary API SHALL return HTTP 502 with a JSON body containing code "AI_UNAVAILABLE", a reason string of the form "<provider>:<failure_kind>", a traveller-friendly message, and a hint string.
2. THE hint field of the AI_UNAVAILABLE Response SHALL contain the local startup command "ollama serve", the model pull command "ollama pull llama3.2:3b", and the alternative of configuring AWS credentials for Bedrock.

### Requirement 6: Frontend Planner Error Surfacing

**User Story:** As a traveller using the web planner, I want to see the actionable backend hint when the AI is unavailable, so that I know how to restore generation instead of seeing a raw network error.

#### Acceptance Criteria

1. WHEN the Frontend Planner receives an AI_UNAVAILABLE Response from the TripMate Backend, THE Frontend Planner SHALL render the hint field of that response as the visible assistant message.
2. WHEN the Frontend Planner receives an AI_UNAVAILABLE Response, THE Frontend Planner SHALL present the reason code in a machine-readable form while keeping the chat surface usable for a retry.

### Requirement 7: Local Knowledge Store

**User Story:** As the product owner, I want a lightweight local document store with curated Kerala knowledge, so that plans stay grounded without an external vector database.

#### Acceptance Criteria

1. THE RagStore SHALL load Knowledge Seeds from every readable JSON file under backend/app/rag/knowledge and expose at least 10 documents whose metadata carries WGS84 coordinates of the form [longitude, latitude].
2. WHEN a Knowledge Seed file or an individual seed document is unreadable or malformed, THE RagStore SHALL skip that file or document and load the remaining documents.
3. WHEN the RagStore receives documents whose ids already exist in the store, THE RagStore SHALL store only the documents with new ids and return the count of newly stored documents.
4. THE RagStore SHALL persist ingested documents and the Embedding Cache as JSON files under the RAG runtime directory configured by RAG_STORE_DIR with default backend/app/rag/knowledge/.runtime.

### Requirement 8: Hybrid Retrieval with First-Class Lexical Fallback

**User Story:** As a traveller on a laptop with the embedding model missing or the Ollama Server stopped, I want retrieval to keep working lexically, so that grounding never depends on the embeddings-only mode.

#### Acceptance Criteria

1. WHEN the OllamaEmbedder returns vectors for the query and the documents, THE RagRetriever SHALL rank documents by cosine similarity and report retrieval mode "embedding".
2. WHEN the OllamaEmbedder returns None for the documents or the query, THE RagRetriever SHALL rank documents using Lexical Retrieval and report retrieval mode "lexical" for the same request.
3. WHILE the embedder has been marked unavailable during the lifetime of a RagRetriever instance, THE RagRetriever SHALL answer every subsequent query with Lexical Retrieval.
4. THE OllamaEmbedder SHALL attempt the Native Ollama API /api/embed endpoint before the /v1/embeddings OpenAI-Compatible endpoint, and THE OllamaEmbedder SHALL return None rather than raise when both endpoints fail.
5. WHEN document vectors are computed, THE RagRetriever SHALL persist the vectors into the Embedding Cache keyed by document id, and THE RagRetriever SHALL reuse cached vectors instead of re-embedding stored documents on subsequent retrievals.
6. THE Lexical Retrieval path SHALL require no network access and no embedding model, producing the same top-k result shape of documents with scores as Dense Retrieval.
7. WHERE the environment variable RAG_ENABLED evaluates to false, THE RagRetriever SHALL return zero chunks for every query.

### Requirement 9: Grounded Prompt Context

**User Story:** As a traveller, I want generated plans to use verified Kerala facts, so that place names and claims match reality.

#### Acceptance Criteria

1. WHEN retrieval returns chunks for a trip query, THE Orchestrator SHALL append a verified-knowledge block to the system prompt containing at most RAG_TOP_K chunks with default 3, each chunk limited to at most 600 characters of document text.
2. THE verified-knowledge block SHALL instruct the generating model to ground place names, landmarks, and cost claims in the provided facts without contradicting the provided facts.
3. WHEN retrieval raises an exception or returns zero chunks, THE Orchestrator SHALL proceed with generation using the system prompt without the verified-knowledge block.

### Requirement 10: RAG API Surface

**User Story:** As a developer integrating TripMate, I want HTTP endpoints for retrieval and ingestion, so that grounding can be queried and extended without touching backend internals.

#### Acceptance Criteria

1. WHEN POST /api/rag/query receives a non-empty query string, THE Rag API SHALL return the query, the retrieval mode of the top result (or "none"), and scored results limited to top_k between 1 and 10 with default RAG_TOP_K.
2. WHEN retrieval raises an unexpected exception during POST /api/rag/query, THE Rag API SHALL return HTTP 500 with a JSON body containing code "RAG_UNAVAILABLE".
3. WHEN POST /api/rag/ingest receives between 1 and 100 documents, THE Rag API SHALL store the documents whose ids are new, drop the cached vectors for every ingested document id, and return the ingested count together with the total document count.
4. THE TripMate Backend SHALL register the Rag API router in backend/app/main.py alongside the Chat API router and the Itinerary API router.

### Requirement 11: Local-Model Output Hardening

**User Story:** As a traveller served by a small local model, I want slightly malformed model output repaired into valid plans, so that generation still produces exactly three usable itineraries.

#### Acceptance Criteria

1. WHEN a provider response contains no create_itinerary tool call or yields an invalid itinerary payload, THE Orchestrator SHALL retry generation exactly once with a reinforced system prompt requiring a create_itinerary tool call carrying exactly 3 plans and exactly duration_days day entries per plan.
2. WHEN the reinforced retry also produces no valid create_itinerary payload, THE Orchestrator SHALL raise a ProviderError with FailureKind INVALID_RESPONSE for conversion into the AI_UNAVAILABLE Response.
3. WHEN tool arguments present the plans array as a stringified JSON value, including double stringification, code fences, or surrounding prose, THE create_itinerary Tool SHALL coerce the arguments into a parsed JSON plans array before validation.
4. WHEN the plans JSON is truncated or malformed with quote-wrapped arrays or unbalanced brackets, THE create_itinerary Tool SHALL apply bracket-balancing repairs before declaring the payload invalid.
5. THE create_itinerary Tool SHALL normalize every accepted payload into exactly 3 plans, each plan carrying exactly duration_days day entries numbered sequentially from 1, with default values filled for missing plan and day fields.
6. WHERE a payload passes coercion and repair, applying coercion and repair twice SHALL produce the same result as applying coercion and repair once, and THE create_itinerary Tool SHALL return exactly 3 validated ItineraryPlan objects for every accepted payload.

### Requirement 12: Local Model Selection Policy

**User Story:** As a traveller without cloud credentials on modest hardware, I want a bounded wait and a faster local model choice, so that the planner either returns plans or a clear error within a tolerable time.

#### Acceptance Criteria

1. WHERE the environment variable OLLAMA_MODEL is configured, THE Ollama Adapter SHALL use the configured model as the default local generation model with default llama3.2:3b.
2. WHERE the environment variable OLLAMA_FALLBACK_MODEL is configured and a generation attempt on the default local model raises a ProviderError with FailureKind TIMEOUT or INVALID_RESPONSE, THE Ollama Adapter SHALL retry the failed generation once using the configured fallback model (for example llama3.2:1b).
3. WHEN Bedrock credentials are absent and local generation runs, THE Chat API and Itinerary API SHALL return either itinerary plans or an AI_UNAVAILABLE Response within LOCAL_GENERATION_DEADLINE_SECONDS seconds with default 300.
4. WHEN the configured local generation model has not been pulled on the machine, THE Ollama Adapter SHALL fail the request with a ProviderError whose message names the exact model pull command for the configured model.

### Requirement 13: Ollama Server Lifecycle Visibility

**User Story:** As a local operator, I want the planner to tell me when the Ollama Server is down and how to start it, so that I can restore generation myself.

#### Acceptance Criteria

1. THE TripMate Backend SHALL treat the Ollama Server as an externally managed dependency whose process lifecycle belongs to the operator.
2. WHEN the Ollama Server is unreachable during a chat or itinerary request, THE Chat API and Itinerary API SHALL return the AI_UNAVAILABLE Response whose hint names the Ollama Server startup command and the local model pull command.
3. WHEN GET /health is called, THE TripMate Backend SHALL return status "ok" together with the current availability of the Bedrock Adapter and the Ollama Server, computed without blocking the response longer than 5 seconds.

### Requirement 14: Offline Tests and Live Smoke Checks

**User Story:** As a developer, I want the failover and RAG behaviour verifiable without network access plus scripted live checks, so that regressions surface in the Test Suite and the live stack is validated before release.

#### Acceptance Criteria

1. THE Test Suite SHALL cover provider failover across FailureKind values, Circuit Breaker recovery, Ollama Adapter route selection and tool-call salvage, both retrieval modes, Embedding Cache persistence, ingest deduplication, the Rag API endpoint contracts, the AI_UNAVAILABLE Response contract, and payload coercion and repair, using stubbed providers and a scripted embedder with no network access.
2. WHEN the Ollama Server is running and Bedrock credentials are optional, a Live Smoke Check SHALL verify GET /health, a POST /api/chat request that returns status needs_info for an incomplete TripRequest, a POST /api/rag/query request that reports a retrieval mode, and a full itinerary generation that returns exactly 3 plans whose day counts equal duration_days.

## Clarifications

### Session 2026-12-20

- Q: Should verification cover the web UI planner page, the backend API endpoints, or both? → A: Both — backend endpoints first, then verify the browser planner picks them up.
- Q: When the AI generates a trip itinerary, what does "better result" mean? → A: Plans must reference real Kerala places and coordinates from the RAG knowledge base (option A). Requirement 9 acceptance criteria are binding for output quality assessment.
- Q: Should the model verification cover llama3.2:3b only, or also llama3.2:1b as the working fallback? → A: Both — 3B as primary, 1B as fallback when 3B times out or returns bad output. Requirement 12.2 (OLLAMA_FALLBACK_MODEL retry-once policy) must be implemented and confirmed working.
- Q: When an endpoint is broken, should fixes be applied immediately or written as tasks? → A: Fix broken endpoints immediately in this session.
- Q: For the frontend planner, should the fix confirm map markers at correct WGS84 coordinates, or just itinerary cards? → A: Map markers at correct WGS84 coordinates from the plan response (option A). DayCard.coordinates must carry RAG-grounded [lng, lat] values and the MapLibre layer must place markers at those positions.
