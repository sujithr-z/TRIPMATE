import {
  haversineKm,
  isValidCoord,
  type Coordinates,
  type RouteSegment,
  type TripDayLocation,
} from './coordinates';

export interface StopThreshold {
  day: number;
  coord: Coordinates;
  distanceKm: number;
  progress: number;
}

export interface ResampledRoute {
  coords: Coordinates[];
  cumKm: number[];
  totalKm: number;
  stops: StopThreshold[];
}

export interface RouteSample {
  coord: Coordinates;
  bearingDeg: number;
  distanceKm: number;
  activeDay: number | null;
}

const DEDUP_EPS_KM = 1e-4; // ~0.1m

export function computeBearingDeg(from: Coordinates, to: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from[1]);
  const lat2 = toRad(to[1]);
  const dLon = toRad(to[0] - from[0]);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Concatenates road RouteSegment geometries (falling back to straight trip.days polyline
 * when segments are empty), deduplicates adjacent vertices, builds cumulative arc-length
 * table, and maps each trip day stop to its progress threshold along the route.
 */
export function buildResampledRoute(
  segments: RouteSegment[],
  days: TripDayLocation[]
): ResampledRoute {
  const raw: Coordinates[] = [];

  if (segments.length > 0) {
    for (const seg of segments) {
      for (const pt of seg.geometry) {
        if (isValidCoord(pt)) raw.push(pt);
      }
    }
  }

  if (raw.length < 2) {
    raw.length = 0;
    for (const d of days) {
      if (isValidCoord(d.coordinates)) raw.push(d.coordinates);
    }
  }

  const coords: Coordinates[] = [];
  for (const pt of raw) {
    const prev = coords[coords.length - 1];
    if (!prev || haversineKm(prev, pt) > DEDUP_EPS_KM) {
      coords.push(pt);
    }
  }

  const cumKm: number[] = [];
  let acc = 0;
  for (let i = 0; i < coords.length; i++) {
    if (i > 0) acc += haversineKm(coords[i - 1], coords[i]);
    cumKm.push(acc);
  }
  const totalKm = acc;

  // Map each valid day monotonically to the closest vertex along the route.
  const stops: StopThreshold[] = [];
  let searchStart = 0;
  for (const d of days) {
    if (!isValidCoord(d.coordinates)) continue;
    if (coords.length === 0) {
      stops.push({ day: d.day, coord: d.coordinates, distanceKm: 0, progress: 0 });
      continue;
    }

    let bestIdx = searchStart;
    let bestDist = Infinity;
    for (let i = searchStart; i < coords.length; i++) {
      const dist = haversineKm(coords[i], d.coordinates);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    searchStart = bestIdx;
    const distanceKm = cumKm[bestIdx] ?? 0;
    const progress = totalKm > 0 ? Math.min(1, Math.max(0, distanceKm / totalKm)) : 0;
    stops.push({ day: d.day, coord: d.coordinates, distanceKm, progress });
  }

  return { coords, cumKm, totalKm, stops };
}

function findSegmentIndex(cumKm: number[], targetKm: number): number {
  let lo = 0;
  let hi = cumKm.length - 2;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cumKm[mid + 1] < targetKm) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

export function sampleRouteAt(route: ResampledRoute, rawProgress: number): RouteSample | null {
  const { coords, cumKm, totalKm, stops } = route;
  if (coords.length === 0) return null;

  const progress = Math.min(1, Math.max(0, rawProgress));

  if (coords.length === 1 || totalKm <= 0) {
    return {
      coord: coords[0],
      bearingDeg: 0,
      distanceKm: 0,
      activeDay: stops[0]?.day ?? null,
    };
  }

  const targetKm = progress * totalKm;
  const idx = findSegmentIndex(cumKm, targetKm);
  const segStart = cumKm[idx];
  const segEnd = cumKm[idx + 1];
  const segLen = segEnd - segStart;
  const t = segLen > 0 ? (targetKm - segStart) / segLen : 0;

  const a = coords[idx];
  const b = coords[idx + 1];
  const coord: Coordinates = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const bearingDeg = computeBearingDeg(a, b);

  let activeDay: number | null = stops[0]?.day ?? null;
  for (const s of stops) {
    if (progress + 0.005 >= s.progress) {
      activeDay = s.day;
    }
  }

  return { coord, bearingDeg, distanceKm: targetKm, activeDay };
}

export function sliceRouteTo(route: ResampledRoute, rawProgress: number): Coordinates[] {
  const { coords, cumKm, totalKm } = route;
  if (coords.length < 2 || totalKm <= 0) return coords;

  const progress = Math.min(1, Math.max(0, rawProgress));
  if (progress <= 0) return [coords[0], coords[0]];
  if (progress >= 1) return coords;

  const targetKm = progress * totalKm;
  const idx = findSegmentIndex(cumKm, targetKm);
  const result = coords.slice(0, idx + 1);

  const segStart = cumKm[idx];
  const segEnd = cumKm[idx + 1];
  const segLen = segEnd - segStart;
  const t = segLen > 0 ? (targetKm - segStart) / segLen : 0;
  const a = coords[idx];
  const b = coords[idx + 1];
  result.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);

  return result;
}

export function getRevealedDays(
  route: ResampledRoute,
  rawProgress: number,
  lead = 0.025
): Set<number> {
  const progress = Math.min(1, Math.max(0, rawProgress));
  const revealed = new Set<number>();
  for (let i = 0; i < route.stops.length; i++) {
    const s = route.stops[i];
    if (i === 0 || progress >= s.progress - lead) {
      revealed.add(s.day);
    }
  }
  return revealed;
}
