'use client';

import { useEffect } from 'react';
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { isValidCoord, type Coordinates, type RouteSegment } from '@/geography/coordinates';

interface RouteLayerProps {
  map: MapLibreMap | null;
  segments: RouteSegment[];
  progress?: number | null;
  styleVersion?: number;
}

const SOURCE_ID = 'tripmate-routes';
const OUTER_GLOW_ID = 'tripmate-routes-outer-glow';
const CASING_LAYER_ID = 'tripmate-routes-casing';
const LINE_LAYER_ID = 'tripmate-routes-line';

/**
 * Merges multiple RouteSegments into one continuous GeoJSON LineString so that
 * MapLibre `line-progress` spans 0..1 end-to-end across the entire trip.
 */
function buildContinuousRouteGeoJSON(segments: RouteSegment[]): GeoJSON.FeatureCollection {
  const coords: Coordinates[] = [];
  for (const seg of segments) {
    for (const pt of seg.geometry) {
      if (!isValidCoord(pt)) continue;
      const prev = coords[coords.length - 1];
      if (!prev || prev[0] !== pt[0] || prev[1] !== pt[1]) {
        coords.push(pt);
      }
    }
  }

  if (coords.length < 2) {
    return { type: 'FeatureCollection', features: [] };
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: coords,
        },
      },
    ],
  };
}

function buildLineGradient(progress: number | null | undefined): ExpressionSpecification {
  if (progress === null || progress === undefined) {
    return [
      'interpolate',
      ['linear'],
      ['line-progress'],
      0,
      '#475569',
      0.55,
      '#3b82f6',
      1,
      '#f97316',
    ];
  }

  // Strictly ascending stop positions required by MapLibre line-gradient.
  const p = Math.min(0.996, Math.max(0.004, progress));
  const pMid = p * 0.65;
  const pEnd = Math.min(1, p + 0.002);

  return [
    'interpolate',
    ['linear'],
    ['line-progress'],
    0,
    '#475569',
    pMid,
    '#3b82f6',
    p,
    '#f97316',
    pEnd,
    'rgba(0,0,0,0)',
  ];
}

function buildGlowGradient(progress: number | null | undefined): ExpressionSpecification {
  if (progress === null || progress === undefined) {
    return [
      'interpolate',
      ['linear'],
      ['line-progress'],
      0,
      'rgba(71,85,105,0.28)',
      0.55,
      'rgba(59,130,246,0.32)',
      1,
      'rgba(249,115,22,0.42)',
    ];
  }

  const p = Math.min(0.996, Math.max(0.004, progress));
  const pEnd = Math.min(1, p + 0.002);

  return [
    'interpolate',
    ['linear'],
    ['line-progress'],
    0,
    'rgba(71,85,105,0.28)',
    p,
    'rgba(249,115,22,0.48)',
    pEnd,
    'rgba(0,0,0,0)',
  ];
}

function buildCasingGradient(progress: number | null | undefined): ExpressionSpecification {
  if (progress === null || progress === undefined) {
    return [
      'interpolate',
      ['linear'],
      ['line-progress'],
      0,
      'rgba(255,255,255,0.85)',
      1,
      'rgba(255,255,255,0.95)',
    ];
  }

  const p = Math.min(0.996, Math.max(0.004, progress));
  const pEnd = Math.min(1, p + 0.002);

  return [
    'interpolate',
    ['linear'],
    ['line-progress'],
    0,
    'rgba(255,255,255,0.85)',
    p,
    'rgba(255,255,255,0.95)',
    pEnd,
    'rgba(0,0,0,0)',
  ];
}

export function RouteLayer({
  map,
  segments,
  progress = null,
  styleVersion = 0,
}: RouteLayerProps) {
  useEffect(() => {
    if (!map) return;

    const applyRoutes = () => {
      if (!map.isStyleLoaded()) return;

      const data = buildContinuousRouteGeoJSON(segments);
      const existing = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;

      if (!existing) {
        map.addSource(SOURCE_ID, {
          type: 'geojson',
          data,
          lineMetrics: true,
        });
      } else {
        existing.setData(data);
      }

      if (!map.getLayer(OUTER_GLOW_ID)) {
        map.addLayer({
          id: OUTER_GLOW_ID,
          type: 'line',
          source: SOURCE_ID,
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-width': 12,
            'line-opacity': 0.9,
            'line-blur': 4,
            'line-gradient': buildGlowGradient(progress),
          },
        });
      } else {
        map.setPaintProperty(OUTER_GLOW_ID, 'line-gradient', buildGlowGradient(progress));
      }

      if (!map.getLayer(CASING_LAYER_ID)) {
        map.addLayer({
          id: CASING_LAYER_ID,
          type: 'line',
          source: SOURCE_ID,
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-width': 7,
            'line-opacity': 0.95,
            'line-gradient': buildCasingGradient(progress),
          },
        });
      } else {
        map.setPaintProperty(CASING_LAYER_ID, 'line-gradient', buildCasingGradient(progress));
      }

      if (!map.getLayer(LINE_LAYER_ID)) {
        map.addLayer({
          id: LINE_LAYER_ID,
          type: 'line',
          source: SOURCE_ID,
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-width': 4.5,
            'line-gradient': buildLineGradient(progress),
          },
        });
      } else {
        map.setPaintProperty(LINE_LAYER_ID, 'line-gradient', buildLineGradient(progress));
      }
    };

    applyRoutes();
    map.on('style.load', applyRoutes);
    map.on('idle', applyRoutes);

    return () => {
      map.off('style.load', applyRoutes);
      map.off('idle', applyRoutes);
    };
  }, [map, segments, progress, styleVersion]);

  return null;
}
