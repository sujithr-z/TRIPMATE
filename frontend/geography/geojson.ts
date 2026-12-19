import { isValidCoord, type RouteSegment, type TripDayLocation } from '@/geography/coordinates';

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: Record<string, unknown>;
    geometry: {
      type: 'Point' | 'LineString';
      coordinates: number[] | number[][];
    };
  }>;
}

export function daysToFeatureCollection(days: TripDayLocation[]): GeoJsonFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: days
      .filter((d) => isValidCoord(d.coordinates))
      .map((d) => ({
        type: 'Feature' as const,
        properties: {
          day: d.day,
          place: d.place,
          color: d.color,
          description: d.description,
          emoji: d.emoji,
        },
        geometry: {
          type: 'Point' as const,
          coordinates: d.coordinates,
        },
      })),
  };
}

export function routesToFeatureCollection(segments: RouteSegment[]): GeoJsonFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: segments.map((s) => ({
      type: 'Feature' as const,
      properties: {
        from_day: s.from_day,
        to_day: s.to_day,
        distance_km: s.distance_km,
        duration_min: s.duration_min,
        approximate: s.approximate,
      },
      geometry: {
        type: 'LineString' as const,
        coordinates: s.geometry,
      },
    })),
  };
}
