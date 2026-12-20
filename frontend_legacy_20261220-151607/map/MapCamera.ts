import type { Map as MapLibreMap } from 'maplibre-gl';
import { getBounds, type Coordinates } from '@/geography/coordinates';

export interface FollowCameraState {
  center: Coordinates;
  bearing: number;
  pitch: number;
  zoom: number;
}

export function flyToDay(
  map: MapLibreMap,
  coord: Coordinates,
  opts: { zoom?: number; pitch?: number; bearing?: number; duration?: number } = {}
): void {
  map.flyTo({
    center: coord,
    zoom: opts.zoom ?? 11.5,
    pitch: opts.pitch ?? 45,
    bearing: opts.bearing ?? -12,
    duration: opts.duration ?? 1200,
    essential: true,
  });
}

export function fitTripBounds(map: MapLibreMap, coords: Coordinates[]): void {
  const bounds = getBounds(coords);
  if (!bounds) return;
  map.fitBounds(bounds, {
    padding: { top: 80, bottom: 80, left: 260, right: 380 },
    duration: 900,
    maxZoom: 11,
  });
}

/**
 * Prologue camera transition: fly smoothly into the start of the animated route.
 */
export function flyToRouteStart(
  map: MapLibreMap,
  coord: Coordinates,
  bearing = 0,
  pitch = 58,
  duration = 1700
): void {
  map.flyTo({
    center: coord,
    zoom: 12,
    pitch,
    bearing,
    duration,
    essential: true,
  });
}

function dampAngleDeg(current: number, target: number, alpha: number): number {
  let delta = ((target - current + 540) % 360) - 180;
  return (current + delta * alpha + 360) % 360;
}

/**
 * Follow camera update: exponentially damped center, bearing (shortest-angle wrap),
 * pitch, and zoom applied with `map.jumpTo` so frames never queue conflicting flyTo calls.
 */
export function updateFollowCamera(
  map: MapLibreMap,
  targetCoord: Coordinates,
  targetBearing: number,
  state: FollowCameraState | null,
  dtSec: number,
  terrain3D: boolean
): FollowCameraState {
  const targetPitch = terrain3D ? 62 : 45;
  const targetZoom = terrain3D ? 11.8 : 11.5;

  if (!state) {
    const cur = map.getCenter();
    const initial: FollowCameraState = {
      center: [cur.lng, cur.lat],
      bearing: map.getBearing(),
      pitch: map.getPitch(),
      zoom: map.getZoom(),
    };
    state = initial;
  }

  const clampedDt = Math.min(0.1, Math.max(0.001, dtSec));
  const posAlpha = 1 - Math.exp(-clampedDt * 4.5);
  const rotAlpha = 1 - Math.exp(-clampedDt * 2.2);
  const miscAlpha = 1 - Math.exp(-clampedDt * 2.5);

  const next: FollowCameraState = {
    center: [
      state.center[0] + (targetCoord[0] - state.center[0]) * posAlpha,
      state.center[1] + (targetCoord[1] - state.center[1]) * posAlpha,
    ],
    bearing: dampAngleDeg(state.bearing, targetBearing, rotAlpha),
    pitch: state.pitch + (targetPitch - state.pitch) * miscAlpha,
    zoom: state.zoom + (targetZoom - state.zoom) * miscAlpha,
  };

  map.jumpTo({
    center: next.center,
    bearing: next.bearing,
    pitch: next.pitch,
    zoom: next.zoom,
  });

  return next;
}
