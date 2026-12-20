'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRevealedDays,
  sampleRouteAt,
  type ResampledRoute,
  type RouteSample,
} from '@/geography/routeAnimation';

export type PlaybackPhase = 'idle' | 'prologue' | 'follow' | 'dwell' | 'epilogue' | 'complete';

export interface RoutePlaybackState {
  playing: boolean;
  phase: PlaybackPhase;
  progress: number; // 0..1 along route during 'follow'/'dwell' (0 in prologue, 1 in epilogue/complete)
  phaseProgress: number; // 0..1 within current phase
  speed: number; // clamped [0.2, 3.0], step 0.2, default 1.0
  activeDay: number | null;
  dwellingDay: number | null;
  revealedDays: ReadonlySet<number>;
  sample: RouteSample | null;
}

export interface RoutePlaybackController extends RoutePlaybackState {
  togglePlay: () => void;
  pause: () => void;
  reset: () => void;
  skipDwell: () => void;
  stepSpeed: (delta: -0.2 | 0.2) => void;
  seek: (progress: number) => void;
}

const PROLOGUE_MS = 1800;
const EPILOGUE_MS = 2000;
export const DWELL_BASE_MS = 6000;
const MIN_SPEED = 0.2;
const MAX_SPEED = 3.0;

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function getFollowBaseMs(totalKm: number): number {
  // Calm, realistic travel speed scaled smoothly between 18s and 36s (120ms/km).
  return Math.min(36000, Math.max(18000, totalKm * 120));
}

function allStopDays(route: ResampledRoute | null): Set<number> {
  const s = new Set<number>();
  if (!route) return s;
  for (const stop of route.stops) s.add(stop.day);
  return s;
}

export function useRoutePlayback(route: ResampledRoute | null): RoutePlaybackController {
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<PlaybackPhase>('idle');
  const [progress, setProgress] = useState(0);
  const [phaseProgress, setPhaseProgress] = useState(0);
  const [speed, setSpeed] = useState(1.0);
  const [dwellingDay, setDwellingDay] = useState<number | null>(null);

  const routeRef = useRef<ResampledRoute | null>(route);
  const phaseRef = useRef<PlaybackPhase>('idle');
  const progressRef = useRef(0);
  const phaseProgressRef = useRef(0);
  const speedRef = useRef(1.0);
  const dwellingDayRef = useRef<number | null>(null);
  const visitedDwellDaysRef = useRef<Set<number>>(new Set());
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  routeRef.current = route;
  speedRef.current = speed;

  // Keep refs in sync with React state transitions triggered by actions.
  const commit = useCallback(
    (
      nextPhase: PlaybackPhase,
      nextProgress: number,
      nextPhaseProgress: number,
      nextPlaying?: boolean,
      nextDwellingDay?: number | null
    ) => {
      phaseRef.current = nextPhase;
      progressRef.current = nextProgress;
      phaseProgressRef.current = nextPhaseProgress;
      setPhase(nextPhase);
      setProgress(nextProgress);
      setPhaseProgress(nextPhaseProgress);
      if (nextPlaying !== undefined) setPlaying(nextPlaying);
      if (nextDwellingDay !== undefined) {
        dwellingDayRef.current = nextDwellingDay;
        setDwellingDay(nextDwellingDay);
      }
    },
    []
  );

  // Stop playback when the route itself changes to empty.
  useEffect(() => {
    if (!route || route.coords.length < 2) {
      if (playing || phase !== 'idle') {
        visitedDwellDaysRef.current.clear();
        commit('idle', 0, 0, false, null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route?.totalKm, route?.coords.length]);

  useEffect(() => {
    if (!playing) {
      lastTsRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const tick = (now: number) => {
      const currentRoute = routeRef.current;
      if (!currentRoute || currentRoute.coords.length < 2) {
        visitedDwellDaysRef.current.clear();
        commit('idle', 0, 0, false, null);
        return;
      }

      if (lastTsRef.current === null) {
        lastTsRef.current = now;
      }
      const dt = Math.min(100, Math.max(0, now - lastTsRef.current));
      lastTsRef.current = now;

      const curPhase = phaseRef.current;
      const spd = speedRef.current;

      if (curPhase === 'prologue') {
        const nextPP = phaseProgressRef.current + dt / PROLOGUE_MS;
        if (nextPP >= 1) {
          const startStop = currentRoute.stops.find(
            (s) => s.progress <= 0.01 && !visitedDwellDaysRef.current.has(s.day)
          );
          if (startStop) {
            visitedDwellDaysRef.current.add(startStop.day);
            commit('dwell', startStop.progress, 0, undefined, startStop.day);
          } else {
            commit('follow', 0, 0, undefined, null);
          }
        } else {
          commit('prologue', 0, nextPP);
        }
      } else if (curPhase === 'follow') {
        const followMs = getFollowBaseMs(currentRoute.totalKm) / spd;
        const nextP = progressRef.current + dt / followMs;
        const crossedStop = currentRoute.stops.find(
          (s) => !visitedDwellDaysRef.current.has(s.day) && s.progress <= nextP
        );
        if (crossedStop) {
          visitedDwellDaysRef.current.add(crossedStop.day);
          commit('dwell', Math.min(1, crossedStop.progress), 0, undefined, crossedStop.day);
        } else if (nextP >= 1) {
          commit('epilogue', 1, 0, undefined, null);
        } else {
          commit('follow', nextP, nextP);
        }
      } else if (curPhase === 'dwell') {
        const dwellMs = DWELL_BASE_MS / spd;
        const nextPP = phaseProgressRef.current + dt / dwellMs;
        if (nextPP >= 1) {
          if (progressRef.current >= 0.999) {
            commit('epilogue', 1, 0, undefined, null);
          } else {
            commit('follow', progressRef.current, progressRef.current, undefined, null);
          }
        } else {
          commit('dwell', progressRef.current, nextPP);
        }
      } else if (curPhase === 'epilogue') {
        const nextPP = phaseProgressRef.current + dt / EPILOGUE_MS;
        if (nextPP >= 1) {
          commit('complete', 1, 1, false, null);
          return;
        }
        commit('epilogue', 1, nextPP);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTsRef.current = null;
    };
  }, [playing, commit]);

  const togglePlay = useCallback(() => {
    const r = routeRef.current;
    if (!r || r.coords.length < 2) return;

    if (playing) {
      setPlaying(false);
      return;
    }

    if (phaseRef.current === 'idle' || phaseRef.current === 'complete') {
      visitedDwellDaysRef.current.clear();
      commit('prologue', 0, 0, true, null);
    } else {
      setPlaying(true);
    }
  }, [playing, commit]);

  const pause = useCallback(() => {
    setPlaying(false);
  }, []);

  const reset = useCallback(() => {
    visitedDwellDaysRef.current.clear();
    commit('idle', 0, 0, false, null);
  }, [commit]);

  const skipDwell = useCallback(() => {
    if (phaseRef.current !== 'dwell') return;
    if (progressRef.current >= 0.999) {
      commit('epilogue', 1, 0, true, null);
    } else {
      commit('follow', progressRef.current, progressRef.current, true, null);
    }
  }, [commit]);

  const stepSpeed = useCallback((delta: -0.2 | 0.2) => {
    setSpeed((prev) => {
      const next = round1(Math.min(MAX_SPEED, Math.max(MIN_SPEED, prev + delta)));
      speedRef.current = next;
      return next;
    });
  }, []);

  const seek = useCallback(
    (raw: number) => {
      const clamped = Math.min(1, Math.max(0, raw));
      const r = routeRef.current;
      visitedDwellDaysRef.current.clear();
      if (r) {
        for (const s of r.stops) {
          if (s.progress < clamped - 0.005) {
            visitedDwellDaysRef.current.add(s.day);
          }
        }
      }
      commit('follow', clamped, clamped, false, null);
    },
    [commit]
  );

  const sample = useMemo(() => {
    if (!route || route.coords.length === 0) return null;
    if (phase === 'idle') return sampleRouteAt(route, 0);
    return sampleRouteAt(route, progress);
  }, [route, phase, progress]);

  const revealedDays = useMemo<ReadonlySet<number>>(() => {
    if (!route || route.stops.length === 0) return new Set<number>();
    if (phase === 'idle' || phase === 'complete' || phase === 'epilogue') {
      return allStopDays(route);
    }
    const revealed = getRevealedDays(route, progress);
    if (dwellingDay !== null) revealed.add(dwellingDay);
    return revealed;
  }, [route, phase, progress, dwellingDay]);

  const activeDay = useMemo(() => {
    if (phase === 'idle' || phase === 'complete') return null;
    if (phase === 'dwell' && dwellingDay !== null) return dwellingDay;
    return sample?.activeDay ?? null;
  }, [phase, sample, dwellingDay]);

  return useMemo(
    () => ({
      playing,
      phase,
      progress,
      phaseProgress,
      speed,
      activeDay,
      dwellingDay,
      revealedDays,
      sample,
      togglePlay,
      pause,
      reset,
      skipDwell,
      stepSpeed,
      seek,
    }),
    [
      playing,
      phase,
      progress,
      phaseProgress,
      speed,
      activeDay,
      dwellingDay,
      revealedDays,
      sample,
      togglePlay,
      pause,
      reset,
      skipDwell,
      stepSpeed,
      seek,
    ]
  );
}
