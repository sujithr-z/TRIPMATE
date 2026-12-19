# Data Model: AI Trip Planner (Pydantic + TypeScript)

## Entities

### `TravelStyle`
`'friends' | 'couple' | 'family' | 'alone'`

### `TripRequest`
- `destination`: `string | null` — target city, region, or country.
- `start_date`: `string | null` — ISO date (`YYYY-MM-DD`).
- `end_date`: `string | null` — ISO date (`YYYY-MM-DD`).
- `duration_days`: `number | null` — integer `1..14`.
- `budget`: `number | null` — positive numeric amount (default currency `INR`).
- `currency`: `string` — defaults to `'INR'`.
- `travel_style`: `TravelStyle | null`.

**Validation Rules (Pydantic)**:
- `budget`, when present, MUST be `> 0`.
- `duration_days`, when present, MUST be between `1` and `14`.
- `end_date`, when both dates are present, MUST be `>= start_date`.

### `DayCard`
- `day_number`: `number` — 1-based index (`1..duration_days`).
- `place_name`: `string` — primary location for the day.
- `description`: `string` — concise activity summary.
- `emoji`: `string` — single expressive icon.
- `colors`: `[string, string]` — hex gradient pair matching the prototype card style.

### `ItineraryPlan`
- `id`: `string` — `"plan-1"`, `"plan-2"`, `"plan-3"`.
- `title`: `string` — short theme name (e.g., `"Backwaters & culture"`).
- `summary`: `string` — brief overview of the plan.
- `days`: `DayCard[]` — ordered list matching `duration_days`.

### `ChatResponse`
Returned by `POST /api/chat`:
- `status`: `'needs_info' | 'ready' | 'error'`
- `missing_fields`: `string[]` (when `needs_info`)
- `follow_up_question`: `string | null` (when `needs_info`)
- `trip_request`: `TripRequest`
- `plans`: `ItineraryPlan[] | null` (when `ready`, length 3)
- `message`: `string | null` (friendly mascot message on error)

## State Transitions

1. **Idle** → User sends chat message.
2. **Thinking** → Frontend calls `POST /api/chat` with `message` and current `trip_request`.
3. **Needs Info** → Mascot asks `follow_up_question` and opens date-range or budget/travel-style panel.
4. **Ready** → Itinerary view renders 3 `ItineraryPlan` options in the plan selector; selecting a plan renders its `DayCard[]`.
5. **Error** → App exits thinking state; mascot displays friendly error message with **Retry**, preserving `trip_request` and last `message`.
