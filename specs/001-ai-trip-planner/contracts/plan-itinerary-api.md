# API Contract: TripMate FastAPI Backend

Base URL: API Gateway HTTP API (deployed via `infrastructure/cdk/`) or `http://localhost:8000` locally.

## Implemented in This Slice (P0 Planner)

### `POST /api/chat`
Talk to the TripMate custom Python orchestrator agent. Extracts trip details, asks follow-up questions if any required detail is missing, or calls `create_itinerary` when ready.

**Request Body**
```json
{
  "message": "4 days in Kerala in January, budget 30000 rupees, with friends",
  "trip_request": {
    "destination": null,
    "start_date": null,
    "end_date": null,
    "duration_days": null,
    "budget": null,
    "currency": "INR",
    "travel_style": null
  }
}
```

**Response (`200 OK` — Missing Info)**
```json
{
  "status": "needs_info",
  "missing_fields": ["start_date", "end_date"],
  "follow_up_question": "Goa sounds amazing! When are you planning to go?",
  "trip_request": {
    "destination": "Goa",
    "start_date": null,
    "end_date": null,
    "duration_days": null,
    "budget": 15000,
    "currency": "INR",
    "travel_style": "couple"
  },
  "plans": null,
  "message": null
}
```

**Response (`200 OK` — Plans Ready)**
```json
{
  "status": "ready",
  "missing_fields": [],
  "follow_up_question": null,
  "trip_request": {
    "destination": "Kerala",
    "start_date": "2027-01-10",
    "end_date": "2027-01-13",
    "duration_days": 4,
    "budget": 30000,
    "currency": "INR",
    "travel_style": "friends"
  },
  "plans": [
    {
      "id": "plan-1",
      "title": "Backwaters & culture",
      "summary": "Heritage streets, calm houseboats, and coastal sunsets.",
      "days": [
        {
          "day_number": 1,
          "place_name": "Fort Kochi",
          "description": "Chinese fishing nets, street art & waterfront cafés.",
          "emoji": "🏛️",
          "colors": ["#f6d38b", "#e89a5b"]
        }
      ]
    }
  ],
  "message": null
}
```

**Response (`502 Bad Gateway` — AI Failure)**
```json
{
  "status": "error",
  "code": "AI_UNAVAILABLE",
  "message": "Oops, my travel compass got stuck! Want to give it another try?"
}
```

---

### `POST /api/itinerary/generate`
Directly invokes the validated `create_itinerary` tool with a complete `TripRequest` and returns 3 structured `ItineraryPlan` objects.

**Request Body**: Complete `TripRequest` (all 4 required fields present).

**Response (`200 OK`)**: `{ "status": "ready", "trip_request": {...}, "plans": [Plan1, Plan2, Plan3] }`.

---

## Placeholder Endpoints (Scaffolded for Later Features)

| Method | Endpoint | Status in this slice |
| --- | --- | --- |
| `POST` | `/api/trips` | Placeholder (`501 Not Implemented`) |
| `GET` | `/api/trips/{id}` | Placeholder (`501 Not Implemented`) |
| `GET` | `/api/destinations/search` | Placeholder (`501 Not Implemented`) |
| `GET` | `/api/destinations/{id}/3d` | Placeholder (`501 Not Implemented`) |
| `GET` | `/api/flights/search` | Placeholder (`501 Not Implemented`) |
| `GET` | `/api/hotels/search` | Placeholder (`501 Not Implemented`) |
| `POST` | `/api/bookings` | Placeholder (`501 Not Implemented`) |
| `GET` | `/api/bookings/{id}` | Placeholder (`501 Not Implemented`) |
