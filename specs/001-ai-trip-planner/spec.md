# Feature Specification: AI Trip Planner

**Feature Branch**: `001-ai-trip-planner`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "A traveller types a trip request in the chat (for example: "4 days in Kerala in January, budget 30000 rupees, with friends"). An AI agent understands it, asks a follow-up question if destination, dates, budget or travel style is missing, and then returns 3 itinerary plans, each with day-by-day cards. The plans appear in the existing itinerary view (plan selector plus day cards) instead of the hardcoded Kerala data. Support multi-day date ranges. If the AI fails, show a friendly message from the mascot and let the user retry. Out of scope for this slice: login, saving trips, real maps, booking."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Generate 3 Tailored Itinerary Plans from Chat (Priority: P1)

A traveller types a complete trip request into the chat bar (for example: `"4 days in Kerala in January, budget 30000 rupees, with friends"`). The AI assistant extracts the destination, multi-day date range, budget, and travel style, displays a thinking state with the mascot, and returns 3 distinct itinerary plans. The traveller sees the 3 plans in the existing itinerary view using the plan selector, selects any plan, and views its day-by-day cards instead of hardcoded sample data.

**Why this priority**: This is the core end-to-end value of TripMate—turning a natural language trip request into actionable, day-by-day itinerary options.

**Independent Test**: Submit a complete trip request containing destination, multi-day dates, budget, and travel style in the chat. Verify that 3 distinct plans appear in the plan selector and each plan displays day-by-day cards matching the requested destination and number of days.

**Acceptance Scenarios**:

1. **Given** the traveller is on the home screen, **When** they submit `"4 days in Kerala in January, budget 30000 rupees, with friends"`, **Then** the assistant transitions through a thinking state and displays 3 distinct itinerary plans in the itinerary view's plan selector.
2. **Given** the 3 itinerary plans are displayed in the plan selector, **When** the traveller selects any plan, **Then** the itinerary view displays day-by-day cards matching the requested trip duration (e.g., 4 day cards for a 4-day trip), with each card showing the day label, place name, short description, and visual highlight.
3. **Given** the traveller requests a destination other than Kerala (e.g., `"3 days in Goa next weekend, 15000 rupees, couple"`), **When** the plans are generated, **Then** all 3 plans and their day cards are tailored to that destination rather than showing hardcoded Kerala data.

---

### User Story 2 - Follow-Up Questions for Missing Trip Details (Priority: P1)

When a traveller submits an incomplete trip request that is missing one or more required details (destination, dates, budget, or travel style), the AI assistant asks a clear, friendly follow-up question from the mascot and provides quick input controls where appropriate (such as a multi-day date range picker, budget field, or travel style chips). Once all 4 details are collected, the assistant proceeds to generate the 3 plans.

**Why this priority**: Real travellers rarely provide every detail in a single message; guided follow-ups ensure the assistant always gathers enough context to produce relevant plans.

**Independent Test**: Submit a partial request such as `"Plan a trip to Goa"`. Verify the assistant asks for the missing details without prematurely generating plans, allows selecting a multi-day date range, entering a budget, and picking a travel style, and then generates 3 plans once complete.

**Acceptance Scenarios**:

1. **Given** a traveller submits `"Plan a trip to Goa"`, **When** the assistant processes the message, **Then** it acknowledges Goa and asks for the missing dates (or next missing detail) rather than generating plans immediately.
2. **Given** the traveller needs to specify dates, **When** the date picker opens, **Then** the traveller can select both a start date and an end date (a multi-day date range) or specify a duration with a start date.
3. **Given** the traveller has provided destination and dates but is missing budget or travel style, **When** the assistant prompts them, **Then** they can supply the remaining detail(s) via chat or the quick-input panel and proceed automatically to plan generation.

---

### User Story 3 - Friendly Error Recovery and Retry (Priority: P2)

If the AI assistant fails to generate itinerary plans (for example, due to a temporary outage, timeout, or unusable response), the traveller sees a friendly, plain-language message from the mascot in the app's voice and a clear way to retry without losing the trip details they already entered.

**Why this priority**: AI services can be slow or occasionally fail; graceful recovery prevents a dead end and builds user trust.

**Independent Test**: Simulate a failed plan-generation response. Verify the mascot displays a friendly error message with a visible retry control, and triggering retry re-submits the existing trip details without asking the traveller to re-enter them.

**Acceptance Scenarios**:

1. **Given** the traveller has submitted all required trip details, **When** plan generation fails or times out, **Then** the app leaves the thinking state, displays a friendly error message from the mascot (with an appropriate expression), and shows a Retry action.
2. **Given** the error message and Retry action are displayed, **When** the traveller taps Retry, **Then** the assistant re-attempts generating the 3 plans using the previously collected destination, dates, budget, and travel style.

---

### Edge Cases

- **Single-day or very long date ranges**: If a traveller selects the same start and end date (1 day), generate 1 day card per plan; if a range exceeds a reasonable length (e.g., more than 14 days), ask the traveller to shorten the trip or cap the generated day cards with a clear note.
- **Ambiguous or relative dates**: Requests like `"in January"` or `"next weekend"` without exact days should be accepted cleanly (defaulting to a sensible multi-day range or prompting to confirm start/end dates).
- **Empty or gibberish input**: Submitting an empty message or text with no recognizable travel intent prompts a friendly nudge from the mascot to share a destination and trip details.
- **Non-numeric or zero budget**: If a traveller enters an invalid budget (e.g., `0` or `"abc"`), the mascot asks for a valid positive budget amount.
- **Duplicate/rapid submissions**: While the assistant is actively generating plans, the submit action is temporarily disabled or ignored so duplicate requests do not overwrite each other.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST accept free-text trip requests from the traveller in the chat input bar.
- **FR-002**: System MUST extract four core trip attributes from the conversation: **destination**, **dates** (supporting multi-day start and end date ranges), **budget**, and **travel style** (`friends`, `couple`, `family`, or `alone`/`solo`).
- **FR-003**: System MUST ask a friendly follow-up question from the mascot whenever any of the four required attributes (destination, dates, budget, or travel style) is missing.
- **FR-004**: System MUST allow travellers to pick a **multi-day date range** (start date and end date) via the date picker panel, in addition to typing dates or duration in chat.
- **FR-005**: System MUST generate **3 distinct itinerary plans** tailored to the traveller's destination, date range, budget, and travel style, replacing the hardcoded sample data.
- **FR-006**: Each generated plan MUST contain a plan title/theme and **day-by-day cards**, with one card per day of the requested trip duration (each card including day number/label, place name, and short description).
- **FR-007**: System MUST render the generated plans inside the existing itinerary view (plan selector + day cards) while preserving the app's visual style, mascot expressions, and transitions.
- **FR-008**: If plan generation fails, times out, or returns an invalid result, the system MUST display a friendly error message from the mascot and provide a **Retry** action that preserves all previously entered trip details.
- **FR-009**: Out of scope for this feature slice: user login/authentication, saving trips across sessions, real interactive maps/navigation, and booking reservations. *(Cognito authentication gate is explicitly deferred to a future slice — see constitution §IV. No auth is required for this feature to be declared complete.)*

### Key Entities

*Note: API/backend payloads use `snake_case` field names (e.g., `start_date`, `end_date`, `travel_style`, `day_number`, `place_name`) matching `data-model.md`.*

- **TripRequest**: Represents the traveller's desired trip, capturing `destination`, `startDate`, `endDate` (or duration in days), `budget` (amount and currency), and `travelStyle` (`friends`, `couple`, `family`, `alone`).
- **ItineraryPlan**: Represents one of the 3 generated trip options, with a `title`/theme, brief summary, and an ordered list of `DayCard` items.
- **DayCard**: Represents a single day within a plan, with `dayNumber`, `placeName`, `description`, and visual styling cue (e.g., accent colors / icon).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of complete trip requests (containing destination, dates, budget, and travel style) return 3 distinct itinerary plans with day-by-day cards matching the requested number of days.
- **SC-002**: 100% of incomplete trip requests missing one or more required details trigger a follow-up question rather than prematurely generating plans.
- **SC-003**: Travellers can complete a multi-day trip planning request (from first message or date range selection to viewing all 3 plans) in under 30 seconds under normal conditions. *(Baseline: Bedrock Claude 3 Haiku in ap-south-1 — median end-to-end latency target. Local Ollama fallback is explicitly excluded from this SLA; it has no latency guarantee.)*
- **SC-004**: When plan generation fails, 100% of failure states display a friendly mascot message and allow retrying without forcing the traveller to re-enter any trip details.
- **SC-005**: The itinerary view displays dynamically generated plans for any requested destination (no hardcoded Kerala data shown for non-Kerala destinations).

## Assumptions

- Default currency is INR (`₹`) when the traveller does not specify a currency, matching the existing prototype.
- When a traveller specifies a month without exact dates (e.g., `"4 days in January"`), the system uses that month and duration to build a 4-day itinerary.
- Travellers have active internet connectivity when requesting AI-generated plans.
- Trip plans exist only for the current session (persisting trips and user accounts are explicitly out of scope for this slice).
