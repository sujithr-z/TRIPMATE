import { z } from "zod";

export const placeSchema = z.object({
  name: z.string().min(1).max(120),
  blurb: z.string().max(400),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const daySchema = z.object({
  day: z.number().int().min(1).max(30),
  city: z.string().min(1).max(80),
  region: z.string().max(120),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  headline: z.string().max(160),
  places: z.array(placeSchema).min(1).max(8),
  schedule: z.array(z.object({ time: z.string().max(20), activity: z.string().max(200) })).max(12),
  stay: z.object({ area: z.string().max(120), why: z.string().max(400) }),
  tips: z.array(z.string().max(300)).max(8),
});

export const planSchema = z.object({
  title: z.string().min(1).max(80),
  destination: z.string().min(1).max(80),
  summary: z.string().max(600),
  days: z.array(daySchema).min(1).max(14),
});

export type TripPlace = z.infer<typeof placeSchema>;
export type TripDay = z.infer<typeof daySchema>;
export type TripPlan = z.infer<typeof planSchema>;

export type Trip = {
  id: string;
  prompt: string;
  title: string;
  destination: string;
  plan: TripPlan;
  createdAt: string;
};

export type TripSummary = {
  id: string;
  title: string;
  destination: string;
  dayCount: number;
  cities: string[];
  createdAt: string;
};

export type LngLat = [number, number];

/** Literal colours for the map canvas, which cannot read CSS tokens. Mirrors --day-1..5 in styles.css. */
export const DAY_HEX = ["#7c4ddb", "#2f7de1", "#2fa35a", "#e0962a", "#d9507a"] as const;
export const DAY_CLASS = ["bg-day-1", "bg-day-2", "bg-day-3", "bg-day-4", "bg-day-5"] as const;

export function dayHex(index: number): string {
  return DAY_HEX[index % DAY_HEX.length] ?? DAY_HEX[0];
}
export function dayClass(index: number): string {
  return DAY_CLASS[index % DAY_CLASS.length] ?? DAY_CLASS[0];
}

const EARTH_KM = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

/** Straight-line distance between two points on the globe, in km. */
export function haversineKm(a: LngLat, b: LngLat): number {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Roads wind: a road trip is roughly 1.3x the straight line between stops. */
export const ROAD_FACTOR = 1.3;
/** Average door-to-door road speed used for the time estimate. */
export const AVG_SPEED_KMH = 50;

/** The stops of a trip in order, skipping consecutive days spent in the same city. */
export function routeStops(plan: TripPlan): { city: string; point: LngLat; dayIndex: number }[] {
  const stops: { city: string; point: LngLat; dayIndex: number }[] = [];
  plan.days.forEach((d, i) => {
    const last = stops[stops.length - 1];
    const point: LngLat = [d.lng, d.lat];
    if (last && haversineKm(last.point, point) < 1) return;
    stops.push({ city: d.city, point, dayIndex: i });
  });
  return stops;
}

/** Estimated road distance (km) and travel time (hours) between all stops. */
export function tripDistance(plan: TripPlan): { km: number; hours: number } {
  const stops = routeStops(plan);
  let straight = 0;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1];
    const b = stops[i];
    if (a && b) straight += haversineKm(a.point, b.point);
  }
  const km = Math.round(straight * ROAD_FACTOR);
  return { km, hours: km / AVG_SPEED_KMH };
}

export function formatHours(hours: number): string {
  const total = Math.round(hours * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** A gently curved path through the stops, for a hand-drawn looking route line. */
export function curvedRoute(points: LngLat[], perSegment = 48): LngLat[] {
  if (points.length < 2) return points.slice();
  const out: LngLat[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const side = i % 2 === 0 ? -1 : 1;
    const cx = (a[0] + b[0]) / 2 - dy * 0.16 * side;
    const cy = (a[1] + b[1]) / 2 + dx * 0.16 * side;
    for (let s = i === 1 ? 0 : 1; s <= perSegment; s++) {
      const t = s / perSegment;
      const u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * cx + t * t * b[0], u * u * a[1] + 2 * u * t * cy + t * t * b[1]]);
    }
  }
  return out;
}

export function summarize(trip: Trip): TripSummary {
  return {
    id: trip.id,
    title: trip.title,
    destination: trip.destination,
    dayCount: trip.plan.days.length,
    cities: routeStops(trip.plan).map((s) => s.city),
    createdAt: trip.createdAt,
  };
}

/** The ready-made sample trip. Edits to it are saved as a new trip so the sample stays as it is. */
export const SAMPLE_TRIP_ID = "11111111-2222-4333-8444-555555555555";
