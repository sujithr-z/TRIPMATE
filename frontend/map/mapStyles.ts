import type { StyleSpecification } from 'maplibre-gl';

export type MapStyleKey = 'satellite' | 'liberty' | 'bright' | 'positron' | 'dark' | 'fiord';

export interface MapStyleOption {
  key: MapStyleKey;
  label: string;
  emoji: string;
  style: string | StyleSpecification;
}

export const TERRARIUM_DEM_SOURCE = {
  type: 'raster-dem' as const,
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  encoding: 'terrarium' as const,
  tileSize: 256,
  maxzoom: 15,
};

const SATELLITE_STYLE: StyleSpecification = {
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
    {
      id: 'esri-satellite-layer',
      type: 'raster',
      source: 'esri-satellite',
    },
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
    key: 'liberty',
    label: 'Liberty',
    emoji: '🗺️',
    style: process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? 'https://tiles.openfreemap.org/styles/liberty',
  },
  { key: 'satellite', label: 'Satellite', emoji: '🛰️', style: SATELLITE_STYLE },
  {
    key: 'bright',
    label: 'Bright',
    emoji: '✨',
    style: 'https://tiles.openfreemap.org/styles/bright',
  },
  {
    key: 'positron',
    label: 'Positron',
    emoji: '🌤️',
    style: 'https://tiles.openfreemap.org/styles/positron',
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
