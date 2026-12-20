import type { StyleSpecification } from 'maplibre-gl';

export type MapStyleKey = 'mt-hybrid' | 'mt-outdoor' | 'liberty' | 'bright' | 'dark' | 'fiord';

export interface MapStyleOption {
  key: MapStyleKey;
  label: string;
  emoji: string;
  style: string | StyleSpecification;
}

const MAPTILER_KEY = process.env.NEXT_PUBLIC_MAPTILER_API_KEY?.trim() || '';

export function hasMapTilerKey(): boolean {
  return MAPTILER_KEY.length > 0;
}

export function getTerrainDemSource() {
  if (MAPTILER_KEY) {
    return {
      type: 'raster-dem' as const,
      url: `https://api.maptiler.com/tiles/terrain-rgb-v2/tiles.json?key=${MAPTILER_KEY}`,
      tileSize: 256,
    };
  }
  return {
    type: 'raster-dem' as const,
    tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
    encoding: 'terrarium' as const,
    tileSize: 256,
    maxzoom: 15,
  };
}

const ESRI_SATELLITE_FALLBACK: StyleSpecification = {
  version: 8,
  sources: {
    'esri-satellite': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Tiles © Esri',
      maxzoom: 19,
    },
    'esri-labels': {
      type: 'raster',
      tiles: [
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
    },
  },
  layers: [
    { id: 'esri-satellite-layer', type: 'raster', source: 'esri-satellite' },
    {
      id: 'esri-labels-layer',
      type: 'raster',
      source: 'esri-labels',
      paint: { 'raster-opacity': 0.85 },
    },
  ],
};

export const MAP_STYLES: MapStyleOption[] = [
  {
    key: 'mt-hybrid',
    label: 'Satellite',
    emoji: '🛰️',
    style: MAPTILER_KEY
      ? `https://api.maptiler.com/maps/hybrid/style.json?key=${MAPTILER_KEY}`
      : ESRI_SATELLITE_FALLBACK,
  },
  {
    key: 'mt-outdoor',
    label: 'Outdoor',
    emoji: '🏔️',
    style: MAPTILER_KEY
      ? `https://api.maptiler.com/maps/outdoor-v2/style.json?key=${MAPTILER_KEY}`
      : 'https://tiles.openfreemap.org/styles/liberty',
  },
  {
    key: 'liberty',
    label: 'Liberty',
    emoji: '🗺️',
    style: 'https://tiles.openfreemap.org/styles/liberty',
  },
  {
    key: 'bright',
    label: 'Bright',
    emoji: '✨',
    style: 'https://tiles.openfreemap.org/styles/bright',
  },
  {
    key: 'dark',
    label: 'Dark',
    emoji: '🌙',
    style: 'https://tiles.openfreemap.org/styles/dark',
  },
  {
    key: 'fiord',
    label: 'Fiord',
    emoji: '🌊',
    style: 'https://tiles.openfreemap.org/styles/fiord',
  },
];

export function getMapStyleByKey(key: MapStyleKey): string | StyleSpecification {
  return (MAP_STYLES.find((s) => s.key === key) ?? MAP_STYLES[0]).style;
}
