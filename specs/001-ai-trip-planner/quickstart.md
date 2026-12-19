# Quickstart Validation Guide: AI Trip Planner (FastAPI + Next.js)

## Prerequisites
- Python 3.12+ and `pytest`
- Node.js 20+ and npm
- Local `.gitignore`d env files (`frontend/.env.local` and `backend/.env`) — see `.env.example` templates

## 1. Backend Tests (`pytest`)
```bash
cd backend
pytest
```
Verify:
- `POST /api/chat` returns `needs_info` when destination, dates, budget, or travel style is missing.
- `POST /api/chat` and `POST /api/itinerary/generate` return 3 validated plans with `len(days) == duration_days` when Bedrock is mocked with valid JSON.
- Bedrock failure / malformed JSON returns `502` with `AI_UNAVAILABLE` and a friendly mascot message.
- Placeholder endpoints return `501 Not Implemented`.

## 2. Run Backend Locally
```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

## 3. Run Frontend Locally
```bash
cd frontend
npm run dev
```
- **Fallback mode**: Set `NEXT_PUBLIC_USE_FALLBACK_PLANS=true` in `frontend/.env.local` to verify the plan selector, day cards, Hero mascot, globe, and light/dark mode offline.
- **Live mode**: Set `NEXT_PUBLIC_USE_FALLBACK_PLANS=false` and `NEXT_PUBLIC_API_URL` to either `http://localhost:8000` or the deployed API Gateway URL.

## Reference
- API Contract: [plan-itinerary-api.md](./contracts/plan-itinerary-api.md)
- Data Model: [data-model.md](./data-model.md)
