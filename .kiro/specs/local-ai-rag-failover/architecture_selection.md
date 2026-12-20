# Architecture Selection: local-ai-rag-failover

## Recommended Architecture: Layered Architecture with Explicit Persistence Boundary

### Rationale
The layered partitioning gives the lowest cross-cutting requirement load (21% vs 46–57% for the alternatives) and the cheapest evolvability (≈1.4 components touched per new requirement), because each concern class — edge contracts, orchestration, provider access, retrieval, persistence — owns its requirements outright. The trade-off is a pragmatic layering bypass: /api/rag/query and /api/rag/ingest call the RetrievalSubsystem/PersistenceBoundary directly from the interface layer, which is accepted to keep retrieval a read/write concern rather than routing it through generation orchestration.

### Components
| Component | Owned State | Responsibility |
|-----------|-------------|----------------|
| InterfaceAdapters | none (stateless mapping) | FastAPI routers (chat, itinerary, rag, health), AI_UNAVAILABLE response mapping with reason+hint, bounded-wait health probe orchestration |
| DomainOrchestrator | TripRequest extraction state, reinforced-retry attempt counter | Field extraction, verified-knowledge prompt assembly, single reinforced retry, create_itinerary validation trigger |
| ProviderAccess | CircuitBreaker state, adapter instances, OLLAMA_MODEL/OLLAMA_FALLBACK_MODEL/deadline policy, EMF emission | ProviderManager failover, retries, recovery probe, Ollama route ladder with tool-call salvage and model ladder, timeout/num_ctx application |
| RetrievalSubsystem | embedder-unavailable flag, in-memory embedding map, RAG_TOP_K/RAG_ENABLED | Hybrid dense/lexical ranking, mode reporting, cache reuse keyed by document id |
| PersistenceBoundary | document store, embedding cache files, RAG_STORE_DIR | RagStore: the only filesystem component; loads knowledge seeds, persists ingested docs and embedding cache as JSON |
| Presentation | none (render state only) | Frontend planner rendering of AI_UNAVAILABLE hint and machine-readable reason; respects Lovable-managed gateway boundaries |

### Information Flow
| From \ To | InterfaceAdapters | DomainOrchestrator | ProviderAccess | RetrievalSubsystem | PersistenceBoundary | Presentation |
|---|---|---|---|---|---|---|
| InterfaceAdapters | — | → | (health probe read) | → (rag endpoints) | — | — |
| DomainOrchestrator | ← return | — | → | → | — | — |
| ProviderAccess | ← return | — | — | — | — | — |
| RetrievalSubsystem | ← return | — | — | — | → | — |
| PersistenceBoundary | ← return | — | — | ← cache/doc reads | — | — |
| Presentation | → HTTP to backend API | — | — | — | — | — |

### Requirement Allocation
| Requirement | Component(s) |
|-------------|--------------|
| REQ-1 Provider chain failover | ProviderAccess |
| REQ-2 Circuit breaker and recovery probe | ProviderAccess |
| REQ-3 Ollama adapter routing and timeouts | ProviderAccess |
| REQ-4 Provider observability (EMF) | ProviderAccess |
| REQ-5 AI unavailability contract | InterfaceAdapters |
| REQ-6 Frontend planner error surfacing | Presentation |
| REQ-7 Local knowledge store | PersistenceBoundary |
| REQ-8 Hybrid retrieval with lexical fallback | RetrievalSubsystem |
| REQ-9 Grounded prompt context | DomainOrchestrator, RetrievalSubsystem |
| REQ-10 RAG API surface | InterfaceAdapters, PersistenceBoundary |
| REQ-11 Local-model output hardening | DomainOrchestrator |
| REQ-12 Local model selection policy | ProviderAccess, InterfaceAdapters (deadline) |
| REQ-13 Ollama lifecycle visibility | InterfaceAdapters (health), ProviderAccess (probe) |
| REQ-14 Offline tests and live smoke | all (verification-only allocation) |

### Key Design-Induced Invariants
- The Rag API layering bypass may never mutate generation or provider state; it touches only RetrievalSubsystem and PersistenceBoundary.
- PersistenceBoundary is the only component with filesystem access; every other component receives documents/vectors through RetrievalSubsystem interfaces.
- ProviderAccess exposes probe() availability reads for health without involving DomainOrchestrator.
- Presentation consumes only the backend-owned AI_UNAVAILABLE contract (code/reason/message/hint); it never gains provider or model knowledge.

### Alternatives Considered
| Candidate | Strength | Weakness | Why Not Selected |
|-----------|----------|----------|-----------------|
| Entity/state-oriented (GenerationSession, ProviderRegistry, KnowledgeCorpus, PlanFactory, ApiEdge, FrontendPresenter) | Excellent per-request state locality; session object natural for deadline+retry bookkeeping | 57% cross-cutting requirements; GenerationSession fans out to registry, corpus, and factory (flow density 0.23) | Retry/deadline policy and grounding context entangle one orchestrating entity with nearly every requirement |
| Use-case/pipeline-oriented (PromptComposer, ProviderChain, PolicyEngine, RetrievalStage, Interpreter, ApiFacade, PersistenceStore, Presenter) | Lowest flow density (0.16); each stage independently testable | 46% cross-cutting requirements; REQ-10 spans three stages; 8 components for one feature; evolvability ≈1.8 | Pipeline sprawl multiplies interface churn per added requirement |

### Metrics Summary
| Metric | Selected (Layered+PersistenceBoundary) | Entity/State-oriented | Pipeline-oriented |
|--------|----------|-------|-------|
| Cross-cutting reqs % | 21% (3 of 14 incl. verification-only REQ-14) | 57% | 46% |
| Cross-cutting invariants % | 30% | 40% | 40% |
| Flow density | 0.20 | 0.23 | 0.16 |
| God object score | 36% (ProviderAccess) | 27% | 15% |
| Sync cycles | 0 | 0 | 0 |
| Max fan-in | 2 | 2 | 3 |
| Max fan-out | 3 | 3 | 3 |
| Evolvability cost | ≈1.4 | ≈1.6 | ≈1.8 |
