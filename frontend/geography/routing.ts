import {
  haversineKm,
  isValidCoord,
  type RouteSegment,
  type TripDayLocation,
} from '@/geography/coordinates';

const DEFAULT_OSRM_URL = process.env.NEXT_PUBLIC_OSRM_URL ?? 'https://router.project-osrm.org';

/**
 * Fetches real road routes between consecutive day stops using OSRM.
 * Gracefully degrades to a clearly flagged approximate path if routing fails.
 */
export async function fetchRoadRoutes(
  days: TripDayLocation[],
  baseUrl: string = DEFAULT_OSRM_URL
): Promise<RouteSegment[]> {
  const validDays = days.filter((d) => isValidCoord(d.coordinates));
  const segments: RouteSegment[] = [];

  for (let i = 0; i < validDays.length - 1; i++) {
    const from = validDays[i];
    const to = validDays[i + 1];
    const url = `${baseUrl.replace(/\/$/, '')}/route/v1/driving/${from.coordinates[0]},${from.coordinates[1]};${to.coordinates[0]},${to.coordinates[1]}?overview=full&geometries=geojson`;

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Routing HTTP ${res.status}`);
      const data = await res.json();
      const route = data?.routes?.[0];
      const coords = route?.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) {
        throw new Error('Missing route geometry');
      }

      segments.push({
        from_day: from.day,
        to_day: to.day,
        geometry: coords,
        distance_km: Number(((route.distance ?? 0) / 1000).toFixed(1)),
        duration_min: Math.round((route.duration ?? 0) / 60),
        approximate: false,
      });
    } catch {
      const km = haversineKm(from.coordinates, to.coordinates);
      segments.push({
        from_day: from.day,
        to_day: to.day,
        geometry: [from.coordinates, to.coordinates],
        distance_km: Number(km.toFixed(1)),
        duration_min: Math.round((km / 45) * 60),
        approximate: true,
      });
    }
  }

  return segments;
}
