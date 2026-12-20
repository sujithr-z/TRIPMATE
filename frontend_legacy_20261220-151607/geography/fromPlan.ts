import type { ItineraryPlan } from '@/types/planner';
import { isValidCoord, type TripDayLocation, type TripMapData } from '@/geography/coordinates';

/**
 * Converts a backend ItineraryPlan into TripMapData consumed by MapLibre and Three.js.
 * Days without valid WGS84 [lng, lat] coordinates are omitted from map markers/routes.
 */
export function planToTripMapData(
  destination: string,
  plan: ItineraryPlan,
  tripId?: string
): TripMapData {
  const days: TripDayLocation[] = [];

  for (const day of plan.days) {
    if (!day.coordinates || !isValidCoord(day.coordinates)) continue;
    days.push({
      day: day.day_number,
      place: day.place_name,
      coordinates: day.coordinates,
      color: day.colors[0] ?? '#6b4fa8',
      description: day.description,
      emoji: day.emoji,
    });
  }

  return {
    trip_id: tripId ?? plan.id,
    destination,
    days,
  };
}
