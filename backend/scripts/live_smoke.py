"""Live smoke check for the TripMate AI stack (REQ-14.2).

Requires a running backend (default http://127.0.0.1:8000) and optionally a
running Ollama server with llama3.2:3b and llama3.2:1b pulled.
Bedrock credentials are optional.

Usage:
    python backend/scripts/live_smoke.py
    python backend/scripts/live_smoke.py --base-url http://localhost:8000
"""

import argparse
import json
import sys
import time

import httpx

PASS = "\033[32m✓\033[0m"
FAIL = "\033[31m✗\033[0m"
WARN = "\033[33m~\033[0m"


def check(label: str, ok: bool, detail: str = "") -> bool:
    icon = PASS if ok else FAIL
    print(f"  {icon}  {label}" + (f": {detail}" if detail else ""))
    return ok


def main(base: str) -> int:
    client = httpx.Client(base_url=base, timeout=600)
    failures = 0

    print(f"\n=== TripMate AI Live Smoke Check — {base} ===\n")

    # 1. Health
    print("1. /health")
    try:
        r = client.get("/health", timeout=10)
        body = r.json()
        ok = r.status_code == 200 and body.get("status") == "ok"
        failures += 0 if check("Status ok", ok) else 1
        providers = body.get("providers", {})
        bedrock = providers.get("bedrock", False)
        ollama = providers.get("ollama", False)
        check("Bedrock available", bedrock, "credentials present" if bedrock else "not configured (ok if local-only)")
        check("Ollama available", ollama, "reachable" if ollama else "⚠ Ollama not reachable — start `ollama serve`")
        if not ollama:
            failures += 1
    except Exception as exc:
        failures += 1
        check("/health call", False, str(exc))

    # 2. Chat needs_info (no LLM required)
    print("\n2. POST /api/chat — needs_info (incomplete trip)")
    try:
        payload = {"message": "Plan a trip to Kerala", "trip_request": {"destination": "Kerala"}}
        r = client.post("/api/chat", json=payload, timeout=30)
        body = r.json()
        ok = r.status_code == 200 and body.get("status") == "needs_info"
        failures += 0 if check("needs_info returned", ok, f"status={body.get('status')}") else 1
        if not ok and body.get("code") == "AI_UNAVAILABLE":
            check("hint present", bool(body.get("hint")), body.get("hint", ""))
            check("reason present", bool(body.get("reason")), body.get("reason", ""))
    except Exception as exc:
        failures += 1
        check("/api/chat call", False, str(exc))

    # 3. RAG query
    print("\n3. POST /api/rag/query — retrieval mode")
    try:
        payload = {"query": "houseboat backwaters Alleppey Kerala", "top_k": 3}
        r = client.post("/api/rag/query", json=payload, timeout=60)
        body = r.json()
        ok = r.status_code == 200 and body.get("mode") in {"embedding", "lexical"}
        failures += 0 if check("Query returned results", ok, f"mode={body.get('mode')} results={len(body.get('results', []))}") else 1
        if ok:
            top = body["results"][0]
            check("Top result is Alleppey", "alleppey" in top["id"].lower(), top["id"])
            check("Coordinates present", bool(top.get("metadata", {}).get("coordinates")), str(top.get("metadata", {}).get("coordinates")))
    except Exception as exc:
        failures += 1
        check("/api/rag/query call", False, str(exc))

    # 4. Full itinerary generation (requires LLM)
    print("\n4. POST /api/itinerary/generate — full AI generation")
    start = time.perf_counter()
    try:
        payload = {
            "destination": "Kerala",
            "duration_days": 2,
            "budget": 20000,
            "currency": "INR",
            "travel_style": "friends",
        }
        r = client.post("/api/itinerary/generate", json=payload, timeout=600)
        elapsed = round(time.perf_counter() - start, 1)
        body = r.json()
        if r.status_code == 200:
            plans = body.get("plans", [])
            ok_count = check("Exactly 3 plans", len(plans) == 3, f"got {len(plans)}")
            failures += 0 if ok_count else 1
            for i, plan in enumerate(plans[:3], 1):
                days = plan.get("days", [])
                ok_days = check(f"Plan {i} has 2 days", len(days) == 2, f"got {len(days)}")
                failures += 0 if ok_days else 1
                # Check for Kerala place names and coordinates
                for j, day in enumerate(days, 1):
                    coords = day.get("coordinates")
                    coord_ok = isinstance(coords, list) and len(coords) == 2
                    check(
                        f"  Plan {i} day {j} '{day.get('place_name','')}' has coordinates",
                        coord_ok,
                        str(coords) if coords else "MISSING — RAG grounding may not be injecting WGS84 coords",
                    )
                    if not coord_ok:
                        failures += 1
            check(f"Completed in {elapsed}s", True)
        elif r.status_code == 502:
            hint = body.get("hint", "")
            reason = body.get("reason", "")
            failures += 1
            check("AI unavailable", False, f"reason={reason}")
            print(f"     Hint: {hint}")
        else:
            failures += 1
            check("Unexpected status", False, f"HTTP {r.status_code}: {r.text[:200]}")
    except Exception as exc:
        failures += 1
        check("/api/itinerary/generate call", False, str(exc))

    # 5. RAG ingest round-trip
    print("\n5. POST /api/rag/ingest — dedup round-trip")
    try:
        doc = {"id": "smoke-test-doc", "title": "Smoke Test", "text": "Test document for live smoke check.", "metadata": {}}
        r = client.post("/api/rag/ingest", json={"documents": [doc]}, timeout=30)
        body = r.json()
        first_count = body.get("ingested", -1)
        ok1 = r.status_code == 200 and first_count >= 0
        failures += 0 if check("Ingest adds doc", ok1, f"ingested={first_count}") else 1
        # Re-ingest same id — should add 0
        r2 = client.post("/api/rag/ingest", json={"documents": [doc]}, timeout=30)
        body2 = r2.json()
        ok2 = r2.status_code == 200 and body2.get("ingested") == 0
        failures += 0 if check("Re-ingest deduped", ok2, f"ingested={body2.get('ingested')}") else 1
    except Exception as exc:
        failures += 1
        check("/api/rag/ingest call", False, str(exc))

    print(f"\n{'='*50}")
    if failures == 0:
        print(f"{PASS} All checks passed.")
    else:
        print(f"{FAIL} {failures} check(s) failed.")
    print()
    return 1 if failures else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="TripMate live smoke check")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000", help="Backend base URL")
    args = parser.parse_args()
    sys.exit(main(args.base_url))
