export type Coordinates = [number, number]; // [longitude, latitude]

export interface TripDayLocation {
  day: number;
  place: string;
  coordinates: Coordinates;
  color: string;
  description: string;
  emoji: string;
}

export interface TripMapData {
  trip_id: string;
  destination: string;
  days: TripDayLocation[];
}

export interface RouteSegment {
  from_day: number;
  to_day: number;
  geometry: Coordinates[];
  distance_km: number;
  duration_min: number;
  approximate: boolean;
}

export function isValidCoord(coord: Coordinates | null | undefined): coord is Coordinates {
  if (!Array.isArray(coord) || coord.length !== 2) return false;
  const [lng, lat] = coord;
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

export function getBounds(coords: Coordinates[]): [Coordinates, Coordinates] | null {
  const valid = coords.filter(isValidCoord);
  if (valid.length === 0) return null;

  let minLng = valid[0][0];
  let maxLng = valid[0][0];
  let minLat = valid[0][1];
  let maxLat = valid[0][1];

  for (const [lng, lat] of valid) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

export function haversineKm(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
