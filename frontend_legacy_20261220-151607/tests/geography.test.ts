import { describe, expect, it, vi } from 'vitest';
import { getBounds, isValidCoord, type TripDayLocation } from '@/geography/coordinates';
import { daysToFeatureCollection, routesToFeatureCollection } from '@/geography/geojson';
import { fetchRoadRoutes } from '@/geography/routing';
import { planToTripMapData } from '@/geography/fromPlan';
import { FALLBACK_KERALA_PLANS } from '@/services/fallbackPlans';

const SAMPLE_DAYS: TripDayLocation[] = [
  {
    day: 1,
    place: 'Kochi',
    coordinates: [76.2673, 9.9312],
    color: '#6b4fa8',
    description: 'Fort Kochi & Chinese nets',
    emoji: '🏛️',
  },
  {
    day: 2,
    place: 'Varkala',
    coordinates: [76.7163, 8.7379],
    color: '#2c6eb5',
    description: 'Cliff walk & sunset beach',
    emoji: '🌅',
  },
  {
    day: 3,
    place: 'Alleppey',
    coordinates: [76.3388, 9.4981],
    color: '#2d8a64',
    description: 'Backwaters houseboat',
    emoji: '🛶',
  },
];

describe('geography helpers', () => {
  it('validates WGS84 coordinates and rejects out-of-range pairs', () => {
    expect(isValidCoord([76.2673, 9.9312])).toBe(true);
    expect(isValidCoord([200, 9.9])).toBe(false);
    expect(isValidCoord([76.2, -95])).toBe(false);
  });

  it('computes bounding box across valid day coordinates', () => {
    const bounds = getBounds(SAMPLE_DAYS.map((d) => d.coordinates));
    expect(bounds).toEqual([
      [76.2673, 8.7379],
      [76.7163, 9.9312],
    ]);
  });

  it('builds GeoJSON FeatureCollections for days and route segments', () => {
    const points = daysToFeatureCollection(SAMPLE_DAYS);
    expect(points.features).toHaveLength(3);
    expect(points.features[0].geometry.type).toBe('Point');

    const lines = routesToFeatureCollection([
      {
        from_day: 1,
        to_day: 2,
        geometry: [
          [76.2673, 9.9312],
          [76.7163, 8.7379],
        ],
        distance_km: 165,
        duration_min: 240,
        approximate: true,
      },
    ]);
    expect(lines.features).toHaveLength(1);
    expect(lines.features[0].geometry.type).toBe('LineString');
  });

  it('falls back to approximate straight-line segments when OSRM fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    try {
      const routes = await fetchRoadRoutes(SAMPLE_DAYS);
      expect(routes).toHaveLength(2);
      expect(routes[0].approximate).toBe(true);
      expect(routes[0].distance_km).toBeGreaterThan(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('converts backend ItineraryPlan to TripMapData and drops invalid coordinates', () => {
    const plan = {
      ...FALLBACK_KERALA_PLANS[0],
      days: [
        ...FALLBACK_KERALA_PLANS[0].days,
        {
          day_number: 4,
          place_name: 'Invalid Stop',
          description: 'Out of bounds coord',
          emoji: '❓',
          colors: ['#000000', '#111111'] as [string, string],
          coordinates: [999, 10] as [number, number],
        },
      ],
    };
    const mapData = planToTripMapData('Kerala', plan);
    expect(mapData.days).toHaveLength(3);
    expect(mapData.days[0].place).toBe('Fort Kochi');
    expect(mapData.days[0].coordinates).toEqual([76.2425, 9.9658]);
  });
});
