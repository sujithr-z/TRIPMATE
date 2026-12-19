import type { Map as MapLibreMap } from 'maplibre-gl';
import { getBounds, type Coordinates } from '@/geography/coordinates';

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
