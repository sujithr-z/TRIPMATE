---

description: "Task list for 001-ai-trip-planner implementation"
---

# Tasks: AI Trip Planner

**Input**: Design documents from `/specs/001-ai-trip-planner/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/plan-itinerary-api.md](./contracts/plan-itinerary-api.md)

**Tests**: Included (`pytest` for backend, `Vitest` for frontend planner state logic).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`US1`, `US2`, `US3`) for story phases only
- Every task includes exact file paths

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialize repository structure per `docs/architecture.md` without modifying `app/`.

- [x] T001 Create directory skeleton for `backend/app/`, `backend/tests/`, `frontend/app/`, `frontend/components/`, `frontend/services/`, `frontend/types/`, `infrastructure/cdk/`, and `infrastructure/stacks/`
- [x] T002 [P] Initialize Python backend dependencies (`fastapi`, `uvicorn`, `pydantic`, `boto3`, `httpx`, `mangum`, `pytest`) in `backend/requirements.txt`
- [x] T003 [P] Initialize Next.js + TypeScript + Tailwind + Vitest config in `frontend/package.json`, `frontend/tsconfig.json`, and `frontend/vitest.config.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core configuration, schemas, FastAPI routing shell, placeholder endpoints/tools, and frontend foundation required before user stories.

- [x] T004 [P] Configure `.gitignore`, `backend/.env.example` (`BEDROCK_MODEL_ID`, `AWS_REGION`), and `frontend/.env.example` (`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_USE_FALLBACK_PLANS`) at repo root, `backend/.env.example`, and `frontend/.env.example`
- [x] T005 Create Pydantic models (`TravelStyle`, `TripRequest`, `DayCard`, `ItineraryPlan`, `ChatResponse`) with constraints from `data-model.md` (`TripRequest.budget`, `TripRequest.duration_days`, `TripRequest.end_date`, `TripRequest.currency`, `DayCard.day_number`, `ItineraryPlan.days`) in `backend/app/schemas.py`
- [x] T006 [P] Implement Amazon Bedrock `converse` tool-calling wrapper reading `BEDROCK_MODEL_ID` and `AWS_REGION` in `backend/app/integrations/bedrock.py`
- [x] T007 [P] Create placeholder integration modules (`location.py`, `open_meteo.py`, `overpass.py`, `wikimedia.py`, `amadeus.py`) in `backend/app/integrations/`
- [x] T008 [P] Create placeholder agent tools (`search_destinations.py`, `get_weather.py`, `search_flights.py`, `search_hotels.py`, `calculate_route.py`, `get_3d_destination.py`, `initiate_booking.py`) in `backend/app/agents/tools/`
- [x] T009 Create FastAPI app entrypoint with CORS and Mangum Lambda handler plus placeholder routers returning `501 Not Implemented` (`trips.py`, `destinations.py`, `flights.py`, `hotels.py`, `bookings.py`) in `backend/app/main.py` and `backend/app/api/`
- [x] T010 [P] Create shared TypeScript interfaces matching `data-model.md` in `frontend/types/planner.ts`
- [x] T011 [P] Create fallback Kerala plans module (testing only, gated by `NEXT_PUBLIC_USE_FALLBACK_PLANS`) in `frontend/services/fallbackPlans.ts`
- [x] T012 [P] Create typed API client reading `NEXT_PUBLIC_API_URL` for `POST /api/chat` and `POST /api/itinerary/generate` in `frontend/services/api.ts`
- [x] T013 [P] Port prototype theme variables (light/dark) and mascot/globe animations into `frontend/app/globals.css` and `frontend/app/layout.tsx`

**Checkpoint**: Foundation ready — user story implementation can begin.

---

## Phase 3: User Story 1 - Generate 3 Tailored Itinerary Plans from Chat (Priority: P1) 🎯 MVP

**Goal**: A traveller submits a complete trip request in chat and receives 3 distinct day-by-day itinerary plans in the plan selector + day cards view.

**Independent Test**: Submit `"4 days in Kerala in January, budget 30000 rupees, with friends"` and verify 3 plans appear, each with 4 day cards matching the destination.

### Tests for User Story 1 (Backend)

- [x] T014 [P] [US1] Write `pytest` tests for `POST /api/itinerary/generate` and complete `POST /api/chat` flow with mocked Bedrock returning 3 plans in `backend/tests/test_itinerary.py`

### Backend Implementation & Deployment for User Story 1

- [x] T015 [US1] Implement `create_itinerary` tool with Pydantic validation enforcing `data-model.md` (`ItineraryPlan.days`, `DayCard.day_number`, `TripRequest.duration_days`) in `backend/app/agents/tools/create_itinerary.py`
- [x] T016 [US1] Implement custom Python orchestrator agent invoking `create_itinerary` when all 4 trip fields are present in `backend/app/agents/orchestrator.py`
- [x] T017 [US1] Implement `POST /api/itinerary/generate` endpoint in `backend/app/api/itinerary.py`
- [x] T018 [US1] Implement `POST /api/chat` endpoint wired to the orchestrator agent in `backend/app/api/chat.py`
- [x] T019 [US1] Document and test running the FastAPI backend locally with `uvicorn app.main:app --reload --port 8000` in `specs/001-ai-trip-planner/quickstart.md`
- [x] T020 [US1] Create basic AWS CDK stack (Lambda, API Gateway HTTP API, CORS, throttling, IAM policy scoped to configured `BEDROCK_MODEL_ID`) in `infrastructure/cdk/app.py` and `infrastructure/stacks/api_lambda_stack.py`
- [ ] T021 [US1] Deploy the CDK stack and run a smoke test against the live `POST /api/chat` endpoint

**Checkpoint (Backend Gate)**: Backend verified with a real request (`uvicorn` locally and/or deployed API Gateway) before frontend work starts.

### Frontend Implementation & Tests for User Story 1

- [x] T022 [P] [US1] Port Hero mascot SVG expressions and animations into `frontend/components/HeroMascot.tsx`
- [x] T023 [P] [US1] Port procedural rotating 3D globe canvas into `frontend/components/GlobeCanvas.tsx`
- [x] T024 [P] [US1] Build basic `ChatPanel` (chat input, speech bubble, send button; disable submit while a request is in flight) in `frontend/components/ChatPanel.tsx`
- [x] T025 [US1] Build `ItineraryView` (plan selector + animated route path + day-by-day cards) in `frontend/components/ItineraryView.tsx`
- [x] T026 [US1] Build `planner` and `itinerary` pages connecting `ChatPanel`, `HeroMascot`, `GlobeCanvas`, and `ItineraryView` in `frontend/app/planner/page.tsx`, `frontend/app/itinerary/page.tsx`, and `frontend/app/page.tsx`
- [x] T027 [P] [US1] Write Vitest unit test covering planner state logic (initial state, updating `tripRequest`, switching plans) in `frontend/tests/plannerState.test.ts`

**Checkpoint**: User Story 1 is independently functional and testable (MVP complete).

---

## Phase 4: User Story 2 - Follow-Up Questions for Missing Trip Details (Priority: P1)

**Goal**: Incomplete requests trigger a friendly mascot follow-up question and quick-input panels (including a multi-day date range picker) until all 4 details are collected.

**Independent Test**: Submit `"Plan a trip to Goa"`, confirm the mascot asks for missing dates, pick a start and end date, enter budget and travel style, and confirm 3 Goa plans are generated.

### Tests for User Story 2

- [x] T028 [P] [US2] Write `pytest` tests verifying `needs_info` responses, `missing_fields`, `follow_up_question` for partial requests, and validation for empty messages and zero or non-numeric budgets in `backend/tests/test_chat.py`

### Implementation for User Story 2

- [x] T029 [US2] Extend `orchestrator.py` to detect missing fields (`destination`, dates, `budget`, `travel_style`) and return structured `needs_info` responses in `backend/app/agents/orchestrator.py`
- [x] T030 [US2] Build multi-day date range picker (start date & end date) and budget/travel-style quick-input panels (with validation for empty messages and zero or non-numeric budgets) inside `frontend/components/ChatPanel.tsx`
- [x] T031 [US2] Wire conversational state updates (`TripRequest`) across follow-up turns in `frontend/app/planner/page.tsx`

**Checkpoint**: User Stories 1 and 2 both work independently.

---

## Phase 5: User Story 3 - Friendly Error Recovery and Retry (Priority: P2)

**Goal**: When AI generation fails or times out, the mascot displays a friendly error message and a Retry button without losing entered trip details.

**Independent Test**: Simulate a `502 AI_UNAVAILABLE` response, confirm the mascot shows a friendly message with Retry, and confirm clicking Retry re-submits the preserved `TripRequest`.

### Tests for User Story 3

- [x] T032 [P] [US3] Write `pytest` test verifying Bedrock failure or malformed JSON returns `502` with `code: "AI_UNAVAILABLE"` in `backend/tests/test_chat.py`

### Implementation for User Story 3

- [x] T033 [US3] Handle Bedrock exceptions and Pydantic validation failures with `502 AI_UNAVAILABLE` and friendly mascot message in `backend/app/api/chat.py` and `backend/app/api/itinerary.py`
- [x] T034 [US3] Add friendly mascot error state (`sad` expression) and Retry action preserving `trip_request` and last message in `frontend/components/ChatPanel.tsx` and `frontend/app/planner/page.tsx`

**Checkpoint**: All 3 user stories are independently functional and testable.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Placeholder routes and final end-to-end validation.

- [x] T035 [P] Create placeholder Next.js route stubs (`dashboard`, `destinations`, `explorer-3d`) in `frontend/app/`
- [x] T036 Run `pytest` in `backend/`, `npx vitest run` in `frontend/`, and validate quickstart scenarios from `specs/001-ai-trip-planner/quickstart.md`

---

## Dependencies & Execution Order

- **Setup (Phase 1)** → **Foundational (Phase 2)** → **US1 Backend + CDK + Gate (T014–T021)** → **US1 Frontend + Vitest (T022–T027)** → **US2 (Phase 4)** → **US3 (Phase 5)** → **Polish (Phase 6)**
- Tasks marked `[P]` can run in parallel because they touch different files with no incomplete dependencies.

## Parallel Example: User Story 1 (Frontend)

```text
T022: HeroMascot component in frontend/components/HeroMascot.tsx
T023: GlobeCanvas component in frontend/components/GlobeCanvas.tsx
T024: Basic ChatPanel in frontend/components/ChatPanel.tsx
T027: Vitest planner state test in frontend/tests/plannerState.test.ts
```

## Implementation Strategy

- **MVP First**: Complete Phases 1–3 (`T001`–`T027`), passing the backend gate after `T021` before starting frontend work.
- **Incremental Delivery**: Add US2 (follow-ups + multi-day date range), US3 (error recovery + retry), then Phase 6 (placeholder routes & full validation).
