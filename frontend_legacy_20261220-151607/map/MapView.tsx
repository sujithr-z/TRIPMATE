'use client';

import { useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  isValidCoord,
  type RouteSegment,
  type TripMapData,
} from '@/geography/coordinates';
import { fetchRoadRoutes } from '@/geography/routing';
import type { RoutePlaybackState } from '@/hooks/useRoutePlayback';
import {
  fitTripBounds,
  flyToDay,
  flyToRouteStart,
  updateFollowCamera,
  type FollowCameraState,
} from '@/map/MapCamera';
import { getMapStyleByKey, getTerrainDemSource, type MapStyleKey } from '@/map/mapStyles';
import { RouteLayer } from '@/map/RouteLayer';
import { DestinationMarkers } from '@/map/DestinationMarkers';

export interface ProjectedPoint {
  x: number;
  y: number;
  visible: boolean;
}

interface MapViewProps {
  trip: TripMapData;
  activeDay: number | null;
  styleKey: MapStyleKey;
  terrain3D: boolean;
  fitSignal?: number;
  playback?: RoutePlaybackState;
  onUserInteract?: () => void;
  onSelectDay: (day: number) => void;
  onProjectActive?: (pt: ProjectedPoint) => void;
  onRoutesLoaded?: (segments: RouteSegment[]) => void;
}

export function MapView({
  trip,
  activeDay,
  styleKey,
  terrain3D,
  fitSignal = 0,
  playback,
  onUserInteract,
  onSelectDay,
  onProjectActive,
  onRoutesLoaded,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [segments, setSegments] = useState<RouteSegment[]>([]);
  const [styleVersion, setStyleVersion] = useState(0);

  const activeDayRef = useRef(activeDay);
  const tripRef = useRef(trip);
  const projectRef = useRef(onProjectActive);
  const terrainRef = useRef(terrain3D);
  const playbackRef = useRef(playback);
  const onUserInteractRef = useRef(onUserInteract);
  const followCamRef = useRef<FollowCameraState | null>(null);
  const lastFollowTsRef = useRef<number | null>(null);
  const prevPhaseRef = useRef<string>('idle');
  const updateProjectionFnRef = useRef<(() => void) | null>(null);
  const lastProjectedRef = useRef<ProjectedPoint | null>(null);

  activeDayRef.current = activeDay;
  tripRef.current = trip;
  projectRef.current = onProjectActive;
  terrainRef.current = terrain3D;
  playbackRef.current = playback;
  onUserInteractRef.current = onUserInteract;

  const applyTerrain = (instance: MapLibreMap, enabled: boolean) => {
    if (!instance.isStyleLoaded()) return;
    if (enabled) {
      if (!instance.getSource('tripmate-dem')) {
        instance.addSource('tripmate-dem', getTerrainDemSource());
      }
      instance.setTerrain({ source: 'tripmate-dem', exaggeration: 1.6 });
      if (typeof instance.setSky === 'function') {
        instance.setSky({
          'sky-color': '#6ba6e8',
          'horizon-color': '#f5e6d3',
          'fog-color': '#f5e6d3',
          'sky-horizon-blend': 0.5,
          'horizon-fog-blend': 0.45,
          'fog-ground-blend': 0.3,
        });
      }
      instance.easeTo({ pitch: 58, duration: 900 });
    } else {
      instance.setTerrain(null);
      instance.easeTo({ pitch: 32, duration: 600 });
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Serve MapLibre v6 Web Worker from /public so Next.js bundler doesn't break worker resolution.
    setWorkerUrl('/maplibre-gl-worker.mjs');

    const first = trip.days.find((d) => isValidCoord(d.coordinates));
    const instance = new MapLibreMap({
      container,
      style: getMapStyleByKey(styleKey),
      center: first?.coordinates ?? [76.2673, 9.9312],
      zoom: 3.8,
      pitch: 0,
      bearing: -12,
    });

    instance.addControl(new NavigationControl({ showCompass: true }), 'top-right');

    const updateProjection = () => {
      const cb = projectRef.current;
      if (!cb) return;

      const pb = playbackRef.current;
      let targetCoord: [number, number] | undefined;

      if (pb && pb.phase !== 'idle' && pb.phase !== 'complete' && pb.sample) {
        targetCoord = pb.sample.coord;
      } else {
        const target =
          tripRef.current.days.find((d) => d.day === activeDayRef.current) ??
          tripRef.current.days[0];
        targetCoord = target?.coordinates;
      }

      if (!targetCoord || !isValidCoord(targetCoord)) {
        const prev = lastProjectedRef.current;
        if (!prev || prev.visible !== false || prev.x !== 0 || prev.y !== 0) {
          const next = { x: 0, y: 0, visible: false };
          lastProjectedRef.current = next;
          cb(next);
        }
        return;
      }
      const pt = instance.project(targetCoord);
      const { clientWidth, clientHeight } = container;
      const visible =
        pt.x >= -40 && pt.x <= clientWidth + 40 && pt.y >= -40 && pt.y <= clientHeight + 40;
      const prev = lastProjectedRef.current;
      if (
        !prev ||
        prev.visible !== visible ||
        Math.abs(prev.x - pt.x) >= 0.5 ||
        Math.abs(prev.y - pt.y) >= 0.5
      ) {
        const next = { x: pt.x, y: pt.y, visible };
        lastProjectedRef.current = next;
        cb(next);
      }
    };
    updateProjectionFnRef.current = updateProjection;

    const pauseOnInteract = () => {
      if (playbackRef.current?.playing) {
        onUserInteractRef.current?.();
      }
    };

    instance.on('load', () => {
      fitTripBounds(
        instance,
        tripRef.current.days.map((d) => d.coordinates)
      );
      applyTerrain(instance, terrainRef.current);
      setStyleVersion((v) => v + 1);
      updateProjection();
    });
    instance.on('style.load', () => {
      applyTerrain(instance, terrainRef.current);
      setStyleVersion((v) => v + 1);
      updateProjection();
    });
    instance.on('move', updateProjection);
    instance.on('zoom', updateProjection);
    instance.on('rotate', updateProjection);
    instance.on('pitch', updateProjection);
    instance.on('dragstart', pauseOnInteract);
    instance.on('wheel', pauseOnInteract);

    setMap(instance);
    return () => {
      updateProjectionFnRef.current = null;
      instance.remove();
      setMap(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip.trip_id]);

  // Switch map style live
  const initialStyleRef = useRef(styleKey);
  useEffect(() => {
    if (!map) return;
    if (styleKey === initialStyleRef.current) {
      initialStyleRef.current = '' as MapStyleKey;
      return;
    }
    map.setStyle(getMapStyleByKey(styleKey));
  }, [map, styleKey]);

  // Toggle 3D elevation terrain
  useEffect(() => {
    if (!map) return;
    applyTerrain(map, terrain3D);
  }, [map, terrain3D]);

  // Fit route bounds when triggered
  useEffect(() => {
    if (!map || fitSignal === 0) return;
    fitTripBounds(
      map,
      trip.days.map((d) => d.coordinates)
    );
  }, [map, fitSignal, trip.days]);

  // Fetch road routes and re-fit bounds whenever trip days change (even if trip_id is unchanged)
  useEffect(() => {
    let cancelled = false;
    fetchRoadRoutes(trip.days).then((res) => {
      if (cancelled) return;
      setSegments(res);
      onRoutesLoaded?.(res);
    });
    if (map && map.isStyleLoaded()) {
      fitTripBounds(
        map,
        trip.days.map((d) => d.coordinates)
      );
    }
    return () => {
      cancelled = true;
    };
  }, [map, trip.days, onRoutesLoaded]);

  // Fly camera when active day changes (gated during active playback)
  useEffect(() => {
    if (!map || activeDay === null) return;
    if (playback?.playing) return;
    if (
      playback &&
      (playback.phase === 'prologue' || playback.phase === 'dwell' || playback.phase === 'epilogue')
    ) {
      return;
    }
    const target = trip.days.find((d) => d.day === activeDay);
    if (target && isValidCoord(target.coordinates)) {
      flyToDay(map, target.coordinates, {
        pitch: terrain3D ? 58 : 42,
      });
    }
  }, [map, activeDay, terrain3D, trip.days, playback?.playing, playback?.phase]);

  // 3-phase + dwell route playback camera choreography + hero projection updates
  useEffect(() => {
    if (!map || !playback) return;

    updateProjectionFnRef.current?.();

    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = playback.phase;

    if (!playback.playing) {
      lastFollowTsRef.current = null;
      return;
    }

    if (playback.phase === 'prologue' && prevPhase !== 'prologue' && playback.sample) {
      followCamRef.current = null;
      lastFollowTsRef.current = null;
      flyToRouteStart(
        map,
        playback.sample.coord,
        playback.sample.bearingDeg,
        terrain3D ? 60 : 45,
        1700
      );
    } else if (playback.phase === 'dwell' && prevPhase !== 'dwell' && playback.sample) {
      followCamRef.current = null;
      lastFollowTsRef.current = null;
      flyToDay(map, playback.sample.coord, {
        pitch: terrain3D ? 56 : 42,
      });
    } else if (playback.phase === 'follow' && playback.sample) {
      const now = performance.now();
      const dtSec = lastFollowTsRef.current ? (now - lastFollowTsRef.current) / 1000 : 1 / 60;
      lastFollowTsRef.current = now;
      followCamRef.current = updateFollowCamera(
        map,
        playback.sample.coord,
        playback.sample.bearingDeg,
        followCamRef.current,
        dtSec,
        terrain3D
      );
    } else if (playback.phase === 'epilogue' && prevPhase !== 'epilogue') {
      followCamRef.current = null;
      lastFollowTsRef.current = null;
      fitTripBounds(
        map,
        trip.days.map((d) => d.coordinates)
      );
    }
  }, [map, playback?.playing, playback?.phase, playback?.progress, playback?.sample, terrain3D, trip.days]);

  const routeProgress =
    playback && playback.phase !== 'idle' && playback.phase !== 'complete'
      ? playback.progress
      : null;

  const revealedDays =
    playback &&
    (playback.phase === 'prologue' || playback.phase === 'follow' || playback.phase === 'dwell')
      ? playback.revealedDays
      : undefined;

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <RouteLayer
        map={map}
        segments={segments}
        progress={routeProgress}
        styleVersion={styleVersion}
      />
      <DestinationMarkers
        map={map}
        days={trip.days}
        activeDay={
          playback?.playing || playback?.phase === 'dwell' ? playback.activeDay : activeDay
        }
        revealedDays={revealedDays}
        onSelectDay={onSelectDay}
      />
    </div>
  );
}
