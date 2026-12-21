# TripMate 🧭🐻

An AI-powered travel planning app. Tell it where you want to go, it generates a full day-by-day itinerary, plots it on a 3D map, and lets you explore any destination in an immersive 3D scene — either procedurally generated or GPU-rendered via ComfyUI + TripoSR.

---

## Screenshots

> _Map view, Day panel, and 3D destination scene_

---

## Architecture

```
frontend/          React 19 + TanStack Router/Start + Three.js + MapLibre GL
backend/           FastAPI + Uvicorn + Mangum (AWS Lambda-ready)
ComfyUI/           Local GPU inference (TripoSR image→3D, runs on RTX 2050 4 GB)
```

### How a trip is generated

1. User types a destination in the chat bar
2. Frontend calls `POST /api/chat` → FastAPI
3. Backend picks the best available LLM (Bedrock Claude → Ollama local → fallback)
4. LLM returns a structured JSON plan validated against `planSchema`
5. Plan is saved to Supabase; a shareable link is returned
6. MapLibre renders the route with a satellite/street toggle and 3D tilt
7. Tapping **Explore in 3D** on any place opens the Three.js scene

### 3D scene pipeline

```
MapLibre canvas snapshot (PNG)
        │
        ▼
POST /api/3d/generate
        │
        ▼
ComfyUI (local, port 8188)
  └── TripoSR workflow
        │  image → 3D mesh (GLB)  ~20–30 s on RTX 2050
        ▼
Three.js GLTFLoader → orbit controls
```

If ComfyUI is not running the frontend silently falls back to the procedural Three.js scene (terrain + trees + animated bear mascot).

---

## Stack

### Frontend
| Package | Version | Purpose |
|---------|---------|---------|
| React | 19 | UI |
| TanStack Router + Start | 1.17x | File-based routing + SSR |
| TanStack Query | 5 | Server state |
| Three.js | 0.188 | 3D scenes + GLB loading |
| MapLibre GL | 6 | Interactive satellite map |
| Tailwind CSS | 4 | Styling |
| Supabase JS | 2 | Auth + database client |
| Radix UI | various | Accessible primitives |
| Vite | 8 | Build tool |

### Backend
| Package | Purpose |
|---------|---------|
| FastAPI | API framework |
| Uvicorn | ASGI server |
| Mangum | AWS Lambda adapter |
| boto3 | Bedrock (Claude) + S3 |
| httpx | Async HTTP (ComfyUI client, external APIs) |
| pydantic v2 | Schema validation |

### AI / LLM failover chain
1. **Amazon Bedrock** (Claude 3.x) — cloud, requires AWS credentials
2. **Ollama** (local) — runs any GGUF model, zero cloud cost
3. **Static fallback** — returns a canned Kerala demo trip so the UI never breaks

### RAG (Retrieval-Augmented Generation)
Local knowledge base (`backend/app/rag/knowledge/`) with dense embeddings + BM25 lexical search. Hybrid retrieval re-ranks results before feeding them to the LLM.

---

## Local Development

### Prerequisites
- Node.js 20+
- Python 3.10–3.12 (3.14 is **not** supported by ComfyUI)
- Git

### 1 — Clone
```bash
git clone https://github.com/sujithr-z/TRIPMATE.git
cd TRIPMATE
```

### 2 — Frontend
```bash
cd frontend
npm install
```

Create `frontend/.env.local`:
```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
SUPABASE_URL=your_supabase_url
SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
VITE_TRIPMATE_API_URL=http://localhost:8000
```

```bash
npm run dev        # http://localhost:3000
```

### 3 — Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # macOS/Linux
pip install -r requirements.txt
```

Create `backend/.env`:
```env
# LLM (choose one or both — backend auto-selects)
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_DEFAULT_REGION=us-east-1

OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3

# Supabase
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...

# CORS
CORS_ALLOW_ORIGINS=http://localhost:3000

# ComfyUI (optional — for GPU 3D generation)
COMFYUI_BASE_URL=http://127.0.0.1:8188
COMFYUI_OUTPUT_DIR=C:\Users\YOUR_USERNAME\ComfyUI\output
```

```bash
uvicorn app.main:app --reload --port 8000
```

Health check: http://localhost:8000/health

### 4 — Ollama (optional, for local LLM)
```bash
# Install from https://ollama.com
ollama pull llama3
ollama serve
```

---

## ComfyUI + TripoSR (GPU 3D scene generation)

Requires an NVIDIA GPU with ≥4 GB VRAM. Tested on RTX 2050 (4 GB).

### Setup
```powershell
# 1 — clone ComfyUI (Python 3.12 required)
git clone https://github.com/comfyanonymous/ComfyUI C:\Users\$env:USERNAME\ComfyUI
cd C:\Users\$env:USERNAME\ComfyUI
py -3.12 -m venv .venv

# 2 — install PyTorch with CUDA 12.4
.venv\Scripts\python.exe -m pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124

# 3 — install ComfyUI requirements
.venv\Scripts\python.exe -m pip install -r requirements.txt

# 4 — install TripoSR node pack
cd custom_nodes
git clone https://github.com/MrForExample/ComfyUI-3D-Pack
cd ComfyUI-3D-Pack
..\..\venv\Scripts\pip install -r requirements.txt
cd ..\..

# 5 — download TripoSR weights (~1 GB)
Invoke-WebRequest -Uri "https://huggingface.co/stabilityai/TripoSR/resolve/main/model.ckpt" `
  -OutFile "models\triposr\model.ckpt" -UseBasicParsing

# 6 — start ComfyUI (--lowvram for 4 GB cards)
.venv\Scripts\python.exe main.py --port 8188 --lowvram
```

### Verify
```powershell
.venv\Scripts\python.exe -c "import torch; print(torch.cuda.get_device_name(0))"
# → NVIDIA GeForce RTX 2050
```

Once running, the TripMate frontend will show a 🟢 **GPU-generated scene** badge instead of the procedural fallback.

---

## Deployment

### Frontend — AWS Amplify
```bash
# amplify.yml is already configured at repo root
# Connect the GitHub repo in the Amplify console
# Set env vars in Amplify > App settings > Environment variables
```

### Backend — AWS Lambda
The FastAPI app wraps with Mangum, making it Lambda-compatible:
```python
handler = Mangum(app)   # in app/main.py
```
Deploy via SAM, CDK, or Amplify backend compute.

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | LLM provider availability |
| POST | `/api/chat` | Generate or edit a trip |
| GET | `/api/trips/{id}` | Fetch a saved trip |
| POST | `/api/itinerary/generate` | Direct itinerary generation |
| GET | `/api/destinations/search` | Destination suggestions |
| GET | `/api/flights/search` | Flight search (Amadeus) |
| GET | `/api/hotels/search` | Hotel search (Amadeus) |
| POST | `/api/bookings` | Create a booking |
| GET | `/api/rag/query` | RAG knowledge base query |
| POST | `/api/3d/generate` | Generate GLB from map snapshot |
| GET | `/api/3d/assets/{file}` | Serve generated GLB file |
| GET | `/api/3d/status` | ComfyUI availability check |

---

## Project Structure

```
TRIPMATE/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── DestinationScene.tsx   # Three.js 3D viewer (GLB + procedural)
│   │   │   ├── TripMap.tsx            # MapLibre satellite/street map
│   │   │   ├── DayPanel.tsx           # Day detail drawer
│   │   │   ├── AskBar.tsx             # AI chat input
│   │   │   └── Mascot.tsx             # Bear mascot animations
│   │   ├── hooks/
│   │   │   └── use-3d-scene.ts        # ComfyUI generation hook
│   │   ├── lib/
│   │   │   ├── trip.ts                # Zod schemas + shared types
│   │   │   └── trips.functions.ts     # Server functions (Supabase)
│   │   └── routes/
│   │       ├── index.tsx              # Home / plan page
│   │       └── trip.$tripId.tsx       # Trip view
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI app + router registration
│   │   ├── schemas.py                 # Pydantic models
│   │   ├── api/
│   │   │   ├── chat.py                # Trip generation endpoint
│   │   │   ├── scene_3d.py            # 3D generation endpoint
│   │   │   └── ...
│   │   ├── agents/
│   │   │   └── orchestrator.py        # LLM agent + tool use
│   │   ├── integrations/
│   │   │   ├── comfyui.py             # ComfyUI async client
│   │   │   ├── bedrock.py             # AWS Bedrock adapter
│   │   │   └── llm/                   # Multi-provider LLM manager
│   │   └── rag/                       # Hybrid retrieval (dense + BM25)
│   └── requirements.txt
├── amplify.yml                        # AWS Amplify build config
└── README.md
```

---

## Environment Variables Reference

### Frontend (`.env.local`)
| Variable | Description |
|----------|-------------|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase anon/publishable key |
| `SUPABASE_URL` | Same URL for server functions |
| `SUPABASE_PUBLISHABLE_KEY` | Same key for server functions |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (server only, never expose to browser) |
| `VITE_TRIPMATE_API_URL` | Backend API base URL |

### Backend (`.env`)
| Variable | Default | Description |
|----------|---------|-------------|
| `AWS_DEFAULT_REGION` | `us-east-1` | Bedrock region |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama server |
| `OLLAMA_MODEL` | `llama3` | Model to use |
| `SUPABASE_URL` | — | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | — | Supabase service role key |
| `CORS_ALLOW_ORIGINS` | `http://localhost:3000` | Allowed CORS origins |
| `COMFYUI_BASE_URL` | `http://127.0.0.1:8188` | ComfyUI server |
| `COMFYUI_OUTPUT_DIR` | `C:\Users\...\ComfyUI\output` | GLB output path |
| `COMFYUI_TIMEOUT_SECONDS` | `120` | Max wait for 3D generation |

---

## Contributing

1. Fork the repo
2. Create a feature branch: `git checkout -b feat/your-feature`
3. Commit: `git commit -m "feat: your feature"`
4. Push: `git push origin feat/your-feature`
5. Open a pull request

---

## License

MIT
