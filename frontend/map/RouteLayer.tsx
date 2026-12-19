'use client';

import { useEffect } from 'react';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { RouteSegment } from '@/geography/coordinates';
import { routesToFeatureCollection } from '@/geography/geojson';

interface RouteLayerProps {
  map: MapLibreMap | null;
  segments: RouteSegment[];
  styleVersion?: number;
}

const SOURCE_ID = 'tripmate-routes';
const OUTER_GLOW_ID = 'tripmate-routes-outer-glow';
const CASING_LAYER_ID = 'tripmate-routes-casing';
const LINE_LAYER_ID = 'tripmate-routes-line';

export function RouteLayer({ map, segments, styleVersion = 0 }: RouteLayerProps) {
  useEffect(() => {
    if (!map) return;

    const applyRoutes = () => {
      if (!map.isStyleLoaded()) return;

      const data = routesToFeatureCollection(segments) as unknown as GeoJSON.FeatureCollection;
      const existing = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;

      if (existing) {
        existing.setData(data);
        return;
      }

      map.addSource(SOURCE_ID, { type: 'geojson', data });

      map.addLayer({
        id: OUTER_GLOW_ID,
        type: 'line',
        source: SOURCE_ID,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['case', ['get', 'approximate'], '#f59e0b', '#8b5cf6'],
          'line-width': 14,
          'line-opacity': 0.35,
          'line-blur': 6,
        },
      });

      map.addLayer({
        id: CASING_LAYER_ID,
        type: 'line',
        source: SOURCE_ID,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#ffffff',
          'line-width': 6.5,
          'line-opacity': 0.9,
        },
      });

      map.addLayer({
        id: LINE_LAYER_ID,
        type: 'line',
        source: SOURCE_ID,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['case', ['get', 'approximate'], '#d97706', '#6d28d9'],
          'line-width': 4,
          'line-dasharray': [2, 1.5],
        },
      });
    };

    applyRoutes();
    map.on('style.load', applyRoutes);
    map.on('idle', applyRoutes);

    return () => {
      map.off('style.load', applyRoutes);
      map.off('idle', applyRoutes);
    };
  }, [map, segments, styleVersion]);

  return null;
}
