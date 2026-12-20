'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import {
  isValidCoord,
  type RouteSegment,
  type TripMapData,
} from '@/geography/coordinates';
import { buildResampledRoute, sliceRouteTo } from '@/geography/routeAnimation';
import type { RoutePlaybackState } from '@/hooks/useRoutePlayback';

export type CesiumLayerMode = 'terrain3d' | 'cinematic3d';

interface CesiumMapProps {
  trip: TripMapData;
  activeDay: number | null;
  mode: CesiumLayerMode;
  fitSignal?: number;
  segments?: RouteSegment[];
  playback?: RoutePlaybackState;
  onUserInteract?: () => void;
  onSelectDay?: (day: number) => void;
}

declare global {
  interface Window {
    CESIUM_BASE_URL?: string;
  }
}

const CESIUM_ION_TOKEN = process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN?.trim() || '';

export default function CesiumMap({
  trip,
  activeDay,
  mode,
  fitSignal = 0,
  segments = [],
  playback,
  onUserInteract,
  onSelectDay,
}: CesiumMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const osmBuildingsRef = useRef<Cesium.Cesium3DTileset | null>(null);
  const googleTilesetRef = useRef<Cesium.Cesium3DTileset | null>(null);
  const entitiesRef = useRef<Map<number, Cesium.Entity>>(new Map());
  const baseRouteEntityRef = useRef<Cesium.Entity | null>(null);
  const activeRouteEntityRef = useRef<Cesium.Entity | null>(null);
  const travelerEntityRef = useRef<Cesium.Entity | null>(null);
  const hasPositionedRef = useRef(false);
  const prevPhaseRef = useRef<string>('idle');

  const onSelectDayRef = useRef(onSelectDay);
  const onUserInteractRef = useRef(onUserInteract);
  const playbackRef = useRef(playback);
  onSelectDayRef.current = onSelectDay;
  onUserInteractRef.current = onUserInteract;
  playbackRef.current = playback;

  const [viewerReady, setViewerReady] = useState(false);
  const [loadingLayer, setLoadingLayer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const resampledRoute = useMemo(
    () => buildResampledRoute(segments, trip.days),
    [segments, trip.days]
  );

  const safeRequestRender = useCallback((viewer: Cesium.Viewer | null) => {
    const el = containerRef.current;
    if (!viewer || viewer.isDestroyed() || !el) return;
    if (el.clientWidth === 0 || el.clientHeight === 0) return;
    viewer.scene.requestRender();
  }, []);

  const positionCameraAtStop = useCallback(
    (
      viewer: Cesium.Viewer,
      lng: number,
      lat: number,
      layerMode: CesiumLayerMode,
      instant: boolean
    ) => {
      const range = layerMode === 'cinematic3d' ? 2400 : 3200;
      const pitch = Cesium.Math.toRadians(layerMode === 'cinematic3d' ? -32 : -36);
      const destination = Cesium.Cartesian3.fromDegrees(lng, lat - 0.014, range);
      const orientation = {
        heading: Cesium.Math.toRadians(0),
        pitch,
        roll: 0,
      };
      viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
      if (instant) {
        viewer.camera.setView({ destination, orientation });
      } else {
        viewer.camera.flyTo({ destination, orientation, duration: 1.4 });
      }
      safeRequestRender(viewer);
    },
    [safeRequestRender]
  );

  const fitAllStops = useCallback(
    (viewer: Cesium.Viewer, tripData: TripMapData, instant = false) => {
      const valid = tripData.days.filter((d) => isValidCoord(d.coordinates));
      if (valid.length === 0) return;

      if (valid.length === 1) {
        const [lng, lat] = valid[0].coordinates;
        positionCameraAtStop(viewer, lng, lat, mode, instant);
        return;
      }

      const positions = valid.map((d) =>
        Cesium.Cartesian3.fromDegrees(d.coordinates[0], d.coordinates[1])
      );
      const boundingSphere = Cesium.BoundingSphere.fromPoints(positions);
      const offset = new Cesium.HeadingPitchRange(
        0,
        Cesium.Math.toRadians(-48),
        Math.max(boundingSphere.radius * 2.6, 5000)
      );
      viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
      if (instant) {
        viewer.camera.viewBoundingSphere(boundingSphere, offset);
        viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
      } else {
        viewer.camera.flyToBoundingSphere(boundingSphere, { duration: 1.4, offset });
      }
      safeRequestRender(viewer);
    },
    [positionCameraAtStop, mode, safeRequestRender]
  );

  // Initialize Cesium Viewer once per mount (lazy-loaded only when user enters 3D/Cinematic mode).
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!CESIUM_ION_TOKEN) {
      setError(
        'Missing NEXT_PUBLIC_CESIUM_ION_TOKEN. Add your Cesium ion token to .env.local to enable 3D Terrain, OSM Buildings, and Google Photorealistic 3D Tiles.'
      );
      return;
    }

    window.CESIUM_BASE_URL = '/cesium';
    Cesium.Ion.defaultAccessToken = CESIUM_ION_TOKEN;

    let viewer: Cesium.Viewer;
    try {
      viewer = new Cesium.Viewer(container, {
        terrain: Cesium.Terrain.fromWorldTerrain(),
        baseLayerPicker: false,
        animation: false,
        timeline: false,
        geocoder: false,
        homeButton: false,
        sceneModePicker: false,
        navigationHelpButton: false,
        fullscreenButton: false,
        selectionIndicator: false,
        infoBox: false,
        // Keep Cesium & Google attribution credits visible (required by terms).
        requestRenderMode: true,
        maximumRenderTimeChange: Infinity,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? `Failed to initialize CesiumJS viewer: ${err.message}`
          : 'Failed to initialize CesiumJS viewer. Check WebGL support and your Cesium ion token.'
      );
      return;
    }

    viewerRef.current = viewer;
    hasPositionedRef.current = false;
    viewer.scene.globe.depthTestAgainstTerrain = true;
    setError(null);
    setViewerReady(true);

    // Handle WebGL context loss explicitly instead of leaving a dead canvas.
    const onContextLost = (event: Event) => {
      event.preventDefault();
      setError(
        'The browser lost the 3D WebGL graphics context (often due to low GPU memory or too many open tabs). Close unused tabs and click Retry.'
      );
    };
    const canvas = viewer.scene.canvas;
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    // Handle stop clicks & pause playback on manual camera interaction
    const handler = new Cesium.ScreenSpaceEventHandler(canvas);
    handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(movement.position);
      if (Cesium.defined(picked) && picked.id instanceof Cesium.Entity) {
        const dayNum = picked.id.properties?.dayNumber?.getValue(Cesium.JulianDate.now());
        if (typeof dayNum === 'number') {
          onSelectDayRef.current?.(dayNum);
        }
      }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

    const pauseIfPlaying = () => {
      if (playbackRef.current?.playing) {
        onUserInteractRef.current?.();
      }
    };
    handler.setInputAction(pauseIfPlaying, Cesium.ScreenSpaceEventType.LEFT_DOWN);
    handler.setInputAction(pauseIfPlaying, Cesium.ScreenSpaceEventType.WHEEL);

    // Keep Cesium canvas sized to its container (guard against 0x0 hidden state).
    const resizeObserver = new ResizeObserver(() => {
      if (!viewer.isDestroyed() && container.clientWidth > 0 && container.clientHeight > 0) {
        viewer.resize();
        viewer.scene.requestRender();
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      handler.destroy();
      osmBuildingsRef.current = null;
      googleTilesetRef.current = null;
      entitiesRef.current.clear();
      baseRouteEntityRef.current = null;
      activeRouteEntityRef.current = null;
      travelerEntityRef.current = null;
      viewerRef.current = null;
      hasPositionedRef.current = false;
      setViewerReady(false);
      if (!viewer.isDestroyed()) {
        viewer.destroy();
      }
    };
  }, [retryTick]);

  // Switch between Mode 2 (OSM Buildings + World Terrain) and Mode 3 (Google Photorealistic 3D Tiles)
  // without destroying or recreating tilesets — protects the 1,000 root tiles/mo free quota.
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewerReady || !viewer || viewer.isDestroyed()) return;

    let cancelled = false;
    const syncLayers = async () => {
      setError(null);
      setLoadingLayer(true);
      try {
        if (mode === 'terrain3d') {
          if (googleTilesetRef.current) {
            googleTilesetRef.current.show = false;
          }
          viewer.scene.globe.show = true;

          if (!osmBuildingsRef.current) {
            const buildings = await Cesium.createOsmBuildingsAsync();
            if (cancelled || viewer.isDestroyed()) return;
            osmBuildingsRef.current = buildings;
            viewer.scene.primitives.add(buildings);
          }
          osmBuildingsRef.current.show = true;
        } else {
          if (!googleTilesetRef.current) {
            // Created once per session and reused across mode toggles.
            const tileset = await Cesium.createGooglePhotorealistic3DTileset({
              onlyUsingWithGoogleGeocoder: true,
            });
            if (cancelled || viewer.isDestroyed()) return;
            googleTilesetRef.current = tileset;
            viewer.scene.primitives.add(tileset);
          }
          googleTilesetRef.current.show = true;
          if (osmBuildingsRef.current) {
            osmBuildingsRef.current.show = false;
          }
          viewer.scene.globe.show = false;
        }
        safeRequestRender(viewer);
      } catch (err) {
        if (cancelled) return;
        const label =
          mode === 'cinematic3d'
            ? 'Google Photorealistic 3D Tiles'
            : 'Cesium OSM Buildings';
        const message = err instanceof Error ? err.message : String(err);
        setError(
          `Could not load ${label}. Confirm it is enabled in your Cesium ion Asset Depot and that your token allows this origin. (${message})`
        );
      } finally {
        if (!cancelled) setLoadingLayer(false);
      }
    };

    void syncLayers();
    return () => {
      cancelled = true;
    };
  }, [viewerReady, mode, retryTick, safeRequestRender]);

  // Incrementally sync trip day stop entities (update in-place instead of clearing/recreating).
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewerReady || !viewer || viewer.isDestroyed()) return;

    const registry = entitiesRef.current;
    const validDayNumbers = new Set<number>();
    const highlightDay =
      playback?.playing || playback?.phase === 'dwell' ? playback.activeDay : activeDay;
    const filterByRevealed =
      playback &&
      (playback.phase === 'prologue' || playback.phase === 'follow' || playback.phase === 'dwell');

    for (const day of trip.days) {
      if (!isValidCoord(day.coordinates)) continue;
      validDayNumbers.add(day.day);

      const [lng, lat] = day.coordinates;
      const isSelected = highlightDay === day.day;
      const isVisible = filterByRevealed ? playback.revealedDays.has(day.day) : true;
      const pos = Cesium.Cartesian3.fromDegrees(lng, lat);

      const existing = registry.get(day.day);
      if (existing) {
        existing.position = new Cesium.ConstantPositionProperty(pos);
        existing.show = isVisible;
        if (existing.point) {
          existing.point.pixelSize = new Cesium.ConstantProperty(isSelected ? 18 : 13);
          existing.point.outlineWidth = new Cesium.ConstantProperty(isSelected ? 3 : 2);
          existing.point.color = new Cesium.ConstantProperty(
            Cesium.Color.fromCssColorString(day.color || '#6b4fa8')
          );
        }
        if (existing.label) {
          existing.label.text = new Cesium.ConstantProperty(
            `${day.emoji ? `${day.emoji} ` : ''}Day ${day.day}: ${day.place}`
          );
          existing.label.font = new Cesium.ConstantProperty(
            isSelected ? 'bold 14px system-ui, sans-serif' : '600 12px system-ui, sans-serif'
          );
        }
        continue;
      }

      const entity = viewer.entities.add({
        name: `Day ${day.day}: ${day.place}`,
        position: pos,
        show: isVisible,
        properties: { dayNumber: day.day },
        point: {
          pixelSize: isSelected ? 18 : 13,
          color: Cesium.Color.fromCssColorString(day.color || '#6b4fa8'),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: isSelected ? 3 : 2,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: `${day.emoji ? `${day.emoji} ` : ''}Day ${day.day}: ${day.place}`,
          font: isSelected ? 'bold 14px system-ui, sans-serif' : '600 12px system-ui, sans-serif',
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.fromCssColorString('#1e101c'),
          outlineWidth: 4,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -16),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
      registry.set(day.day, entity);
    }

    for (const [dayNum, ent] of registry.entries()) {
      if (!validDayNumbers.has(dayNum)) {
        viewer.entities.remove(ent);
        registry.delete(dayNum);
      }
    }

    safeRequestRender(viewer);
  }, [
    viewerReady,
    trip.days,
    activeDay,
    playback?.playing,
    playback?.activeDay,
    playback?.phase,
    playback?.revealedDays,
    safeRequestRender,
  ]);

  // Sync dim full base polyline + growing orange overlay polyline + reusable traveler marker.
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewerReady || !viewer || viewer.isDestroyed()) return;

    const fullPositions = resampledRoute.coords.map((c) =>
      Cesium.Cartesian3.fromDegrees(c[0], c[1])
    );

    if (fullPositions.length >= 2) {
      if (!baseRouteEntityRef.current) {
        baseRouteEntityRef.current = viewer.entities.add({
          polyline: {
            positions: fullPositions,
            width: 3.5,
            clampToGround: true,
            material: Cesium.Color.fromCssColorString('#475569').withAlpha(0.55),
          },
        });
      } else if (baseRouteEntityRef.current.polyline) {
        baseRouteEntityRef.current.polyline.positions = new Cesium.ConstantProperty(fullPositions);
      }

      const isAnimating =
        playback && playback.phase !== 'idle' && playback.phase !== 'complete';
      const activeCoords = isAnimating
        ? sliceRouteTo(resampledRoute, playback.progress)
        : resampledRoute.coords;
      const activePositions = activeCoords.map((c) =>
        Cesium.Cartesian3.fromDegrees(c[0], c[1])
      );

      if (activePositions.length >= 2) {
        if (!activeRouteEntityRef.current) {
          activeRouteEntityRef.current = viewer.entities.add({
            polyline: {
              positions: activePositions,
              width: 5,
              clampToGround: true,
              material: new Cesium.PolylineGlowMaterialProperty({
                glowPower: 0.3,
                color: Cesium.Color.fromCssColorString('#f97316'),
              }),
            },
          });
        } else if (activeRouteEntityRef.current.polyline) {
          activeRouteEntityRef.current.polyline.positions = new Cesium.ConstantProperty(
            activePositions
          );
          activeRouteEntityRef.current.show = true;
        }
      }
    } else {
      if (baseRouteEntityRef.current) {
        viewer.entities.remove(baseRouteEntityRef.current);
        baseRouteEntityRef.current = null;
      }
      if (activeRouteEntityRef.current) {
        viewer.entities.remove(activeRouteEntityRef.current);
        activeRouteEntityRef.current = null;
      }
    }

    // Reusable ground-clamped traveler marker updated in place.
    const sample = playback?.sample;
    const showTraveler =
      !!sample && !!playback && playback.phase !== 'idle' && playback.phase !== 'complete';

    if (sample && isValidCoord(sample.coord)) {
      const travelerPos = Cesium.Cartesian3.fromDegrees(sample.coord[0], sample.coord[1]);
      if (!travelerEntityRef.current) {
        travelerEntityRef.current = viewer.entities.add({
          position: travelerPos,
          show: showTraveler,
          point: {
            pixelSize: 16,
            color: Cesium.Color.fromCssColorString('#f97316'),
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 3,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
        });
      } else {
        travelerEntityRef.current.position = new Cesium.ConstantPositionProperty(travelerPos);
        travelerEntityRef.current.show = showTraveler;
      }
    } else if (travelerEntityRef.current) {
      travelerEntityRef.current.show = false;
    }

    safeRequestRender(viewer);
  }, [viewerReady, resampledRoute, playback, safeRequestRender]);

  // Position camera immediately on initial mount (avoid starfield), then fly smoothly on changes.
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewerReady || !viewer || viewer.isDestroyed()) return;
    if (playback?.playing) return;
    if (
      playback &&
      (playback.phase === 'prologue' || playback.phase === 'dwell' || playback.phase === 'epilogue')
    ) {
      return;
    }

    const instant = !hasPositionedRef.current;
    hasPositionedRef.current = true;

    if (activeDay !== null) {
      const target = trip.days.find((d) => d.day === activeDay);
      if (target && isValidCoord(target.coordinates)) {
        positionCameraAtStop(viewer, target.coordinates[0], target.coordinates[1], mode, instant);
        return;
      }
    }
    fitAllStops(viewer, trip, instant);
  }, [
    viewerReady,
    activeDay,
    mode,
    trip,
    positionCameraAtStop,
    fitAllStops,
    playback?.playing,
    playback?.phase,
  ]);

  // 3-phase playback camera choreography preserving requestRenderMode: true
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewerReady || !viewer || viewer.isDestroyed() || !playback) return;

    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = playback.phase;

    if (!playback.playing) return;

    // Higher follow altitude in cinematic3d (2600m) reduces Google 3D Tiles churn under quota.
    const followRangeM = mode === 'cinematic3d' ? 2600 : 3200;
    const followPitchRad = Cesium.Math.toRadians(mode === 'cinematic3d' ? -33 : -36);

    const computeTrailingCamera = (lng: number, lat: number, bearingDeg: number) => {
      const headingRad = Cesium.Math.toRadians(bearingDeg);
      const backDistKm = (followRangeM / 1000) * 0.9;
      const latRad = Cesium.Math.toRadians(lat);
      const dLat = -(backDistKm / 111.32) * Math.cos(headingRad);
      const dLng =
        -(backDistKm / (111.32 * Math.max(0.2, Math.cos(latRad)))) * Math.sin(headingRad);
      return {
        destination: Cesium.Cartesian3.fromDegrees(lng + dLng, lat + dLat, followRangeM),
        orientation: {
          heading: headingRad,
          pitch: followPitchRad,
          roll: 0,
        },
      };
    };

    if (playback.phase === 'prologue' && prevPhase !== 'prologue' && playback.sample) {
      const [lng, lat] = playback.sample.coord;
      const cam = computeTrailingCamera(lng, lat, playback.sample.bearingDeg);
      viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
      viewer.camera.flyTo({
        destination: cam.destination,
        orientation: cam.orientation,
        duration: 1.6,
      });
      safeRequestRender(viewer);
    } else if (playback.phase === 'dwell' && prevPhase !== 'dwell' && playback.sample) {
      const [lng, lat] = playback.sample.coord;
      positionCameraAtStop(viewer, lng, lat, mode, false);
    } else if (playback.phase === 'follow' && playback.sample) {
      const [lng, lat] = playback.sample.coord;
      const cam = computeTrailingCamera(lng, lat, playback.sample.bearingDeg);
      viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
      viewer.camera.setView({
        destination: cam.destination,
        orientation: cam.orientation,
      });
      safeRequestRender(viewer);
    } else if (playback.phase === 'epilogue' && prevPhase !== 'epilogue') {
      fitAllStops(viewer, trip, false);
    }
  }, [viewerReady, playback, mode, trip, fitAllStops, positionCameraAtStop, safeRequestRender]);

  // Explicit fit bounds trigger
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewerReady || !viewer || viewer.isDestroyed() || fitSignal === 0) return;
    fitAllStops(viewer, trip, false);
  }, [viewerReady, fitSignal, trip, fitAllStops]);

  return (
    <div className="relative h-full w-full bg-[#120912]">
      <div ref={containerRef} className="h-full w-full" />

      {/* Active layer badge */}
      <div className="pointer-events-none absolute right-4 top-4 z-10 flex items-center gap-2 rounded-full bg-[#26101c]/85 px-3 py-1 text-[11px] font-semibold text-white shadow-lg ring-1 ring-white/15 backdrop-blur-md">
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        <span>
          {mode === 'cinematic3d'
            ? 'Google Photorealistic 3D Tiles (via Cesium ion)'
            : 'Cesium World Terrain + OSM Buildings'}
        </span>
      </div>

      {loadingLayer && !error && (
        <div className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-[#26101c]/90 px-4 py-1.5 text-xs font-semibold text-white shadow-xl ring-1 ring-white/15 backdrop-blur-md">
          Loading {mode === 'cinematic3d' ? 'Photorealistic 3D Tiles…' : '3D Terrain & Buildings…'}
        </div>
      )}

      {error && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1a0d16]/85 p-6 backdrop-blur-sm">
          <div className="max-w-md rounded-3xl bg-[var(--cream)] p-6 text-center text-[var(--ink)] shadow-2xl">
            <h3 className="text-base font-bold">3D View Unavailable</h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--mut)]">{error}</p>
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="mt-4 rounded-full bg-[var(--plum)] px-5 py-2 text-xs font-semibold text-white shadow transition-transform hover:scale-105"
            >
              Retry
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
