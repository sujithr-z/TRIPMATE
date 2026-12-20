# Phase 0 Research: AI Trip Planner (v2 — FastAPI + Bedrock Orchestrator)

## 1. Backend Runtime & Framework

- **Decision**: Python 3.12 with **FastAPI**, **Pydantic v2**, **Boto3**, and **HTTPX**, deployed to **AWS Lambda** via **Mangum** behind Amazon API Gateway (HTTP API).
- **Rationale**: Matches `docs/architecture.md` and TripMate Constitution v2.0.0. FastAPI + Pydantic gives strong request/response validation, automatic OpenAPI docs, and clean modular routers for all planned endpoints.
- **Alternatives considered**:
  - Node.js/TypeScript Lambda: superseded by Constitution v2.0.0.
  - Amazon ECS Fargate: higher idle cost and operational overhead for MVP.

## 2. Custom Python Orchestrator Agent + Bedrock Tool Calling

- **Decision**: Use a single custom Python orchestrator agent in `backend/app/agents/` calling Amazon Bedrock (`converse` API via `boto3`) with tool definitions (`toolConfig`). Implement `create_itinerary` first; register placeholder stubs for the remaining tools (`search_destinations`, `get_weather`, `search_flights`, `search_hotels`, `calculate_route`, `get_3d_destination`, `initiate_booking`).
- **Rationale**: Complies with Constitution Principle VII (no Bedrock Agents). Tool calling gives deterministic, structured JSON validated by Pydantic before any action runs or response returns.
- **Alternatives considered**:
  - Amazon Bedrock Agents: explicitly ruled out by Constitution v2.0.0.

## 2a. Local Ollama Fallback Provider

- **Decision**: A `ProviderManager` wraps both `BedrockAdapter` (primary) and `OllamaAdapter` (fallback). When `BEDROCK_ENABLED=false` or no AWS credentials are detected, `ProviderManager` routes directly to Ollama without attempting Bedrock. A `CircuitBreaker` prevents repeated Bedrock failures from blocking generation.
- **Rationale**: Enables local development and offline testing without AWS credentials. Bedrock remains primary in any deployed environment. The fallback is controlled by `LocalGenerationPolicy.bedrock_credentials_present()` — a pure env-inspection, no network call.
- **Constitution note**: §VII amendment required to formally permit this pattern (tracked as finding C1 in remediation sprint). Amendment wording is in `plan.md § Remediation Sprint`.
- **Alternatives considered**:
  - Ollama-only: ruled out — Bedrock must remain primary per constitution.
  - Feature-flag per request: unnecessary overhead; credential presence is a sufficient gate.

## 3. Initial Endpoints & Placeholder Routes

- **Decision**: Implement `POST /api/chat` and `POST /api/itinerary/generate` first. Scaffold the remaining routers from `docs/architecture.md` as typed FastAPI stub routes returning `501 Not Implemented` (or clearly marked placeholder responses) so the repository structure is ready for P0/P1/P2 features.
- **Rationale**: Delivers the P0 AI Trip Planner slice immediately while keeping the full architecture layout intact.

## 4. Fallback Kerala Plans for Testing

- **Decision**: Retain the hardcoded Kerala plans in `frontend/services/fallbackPlans.ts` behind `NEXT_PUBLIC_USE_FALLBACK_PLANS=true` for offline/deterministic UI testing only. Production errors always return a friendly Hero mascot message with **Retry**.
- **Rationale**: Preserves testability without Bedrock credentials while honoring `FR-008` and `SC-005`.

## 5. Secrets & Prototype Safety

- **Decision**: Keep all API keys in local `.gitignore`d `.env` / `.env.local` files for development and AWS Secrets Manager / SSM Parameter Store in production. Keep `app/` (`Tripmate.html`, `css/`, `js/`) completely untouched as the visual design reference.
- **Rationale**: Strictly enforces Constitution Principles II and IV.
