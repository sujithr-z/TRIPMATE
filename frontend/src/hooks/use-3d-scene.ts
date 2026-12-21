/**
 * use3DScene — manages the lifecycle of a ComfyUI-generated 3D scene.
 *
 * Flow:
 *   1. Caller passes a MapLibre canvas ref + place metadata.
 *   2. This hook snapshots the canvas, POSTs to /api/3d/generate, and tracks
 *      progress (idle → generating → ready | unavailable | error).
 *   3. On "ready" it returns a GLB URL that DestinationScene loads with Three.js.
 *   4. On "unavailable" (ComfyUI not running) or any error, it sets
 *      `fallback = true` so the caller uses the procedural scene instead.
 *
 * The hook is intentionally fire-and-forget on mount: call `retry()` to
 * re-trigger if the user wants to try again.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { TripPlace } from "@/lib/trip";

const API_BASE = (import.meta.env["VITE_API_BASE"] as string | undefined) ?? "http://localhost:8000";

export type SceneStatus =
  | "idle"
  | "snapshotting"
  | "generating"
  | "ready"
  | "unavailable"   // ComfyUI not running — use procedural fallback
  | "error";

export interface Scene3DState {
  status: SceneStatus;
  glbUrl: string | null;
  elapsedS: number | null;
  cached: boolean;
  fallback: boolean;         // true → caller should render procedural scene
  progressLabel: string;
  retry: () => void;
}

/** Grab a base64 PNG from a HTMLCanvasElement. Returns null if canvas is gone. */
function snapshotCanvas(canvas: HTMLCanvasElement | null): string | null {
  if (!canvas) return null;
  try {
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export function use3DScene(
  place: TripPlace,
  /** Ref to the MapLibre <canvas> element — pass null to skip snapshot. */
  mapCanvasRef: React.RefObject<HTMLCanvasElement | null>,
  /** geometry_resolution: 64 (fastest) | 128 (default) | 256 (quality, needs ~4 GB) */
  geometryResolution: 64 | 128 | 256 = 128,
): Scene3DState {
  const [status, setStatus] = useState<SceneStatus>("idle");
  const [glbUrl, setGlbUrl] = useState<string | null>(null);
  const [elapsedS, setElapsedS] = useState<number | null>(null);
  const [cached, setCached] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const runIdRef = useRef(0);

  const generate = useCallback(async () => {
    // Cancel any in-flight request
    abortRef.current?.abort();
    const abort = new AbortController();
    abortRef.current = abort;
    const runId = ++runIdRef.current;

    setStatus("snapshotting");
    setGlbUrl(null);
    setElapsedS(null);
    setCached(false);

    // 1 — snapshot the map canvas (best-effort)
    const snapshot = snapshotCanvas(mapCanvasRef.current);

    // 2 — if no snapshot, skip generation and use procedural
    if (!snapshot) {
      setStatus("unavailable");
      return;
    }

    setStatus("generating");

    try {
      const res = await fetch(`${API_BASE}/api/3d/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: abort.signal,
        body: JSON.stringify({
          place_name: place.name,
          snapshot_base64: snapshot,
          lat: place.lat,
          lng: place.lng,
          geometry_resolution: geometryResolution,
        }),
      });

      if (runId !== runIdRef.current) return; // stale

      if (res.status === 503) {
        // ComfyUI not running — silent fallback, no noise
        setStatus("unavailable");
        return;
      }

      const data = await res.json();

      if (runId !== runIdRef.current) return;

      if (data.status === "ready") {
        const url = data.glb_url.startsWith("http")
          ? data.glb_url
          : `${API_BASE}${data.glb_url}`;
        setGlbUrl(url);
        setElapsedS(data.elapsed_s ?? null);
        setCached(data.cached ?? false);
        setStatus("ready");
      } else if (data.status === "unavailable") {
        setStatus("unavailable");
      } else {
        console.warn("[3d] generation failed:", data.reason);
        setStatus("error");
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      if (runId !== runIdRef.current) return;
      console.warn("[3d] fetch error:", err);
      setStatus("error");
    }
  }, [place.name, place.lat, place.lng, geometryResolution, mapCanvasRef]);

  // Auto-generate when the place changes
  useEffect(() => {
    generate();
    return () => { abortRef.current?.abort(); };
  }, [generate]);

  const fallback = status === "unavailable" || status === "error";

  const progressLabel: string = {
    idle: "Preparing…",
    snapshotting: "Capturing map…",
    generating: "Generating 3D scene on GPU… (20–30 s)",
    ready: "Scene ready",
    unavailable: "Using illustrative preview",
    error: "Using illustrative preview",
  }[status];

  return {
    status,
    glbUrl,
    elapsedS,
    cached,
    fallback,
    progressLabel,
    retry: generate,
  };
}
