# Component Contracts: MapLibre ↔ Three.js Bridge

## Geography Layer (`frontend/geography/`)
- `coordinates.ts`
  - `isValidCoord(coord: [number, number]): boolean`
  - `getBounds(coords: [number, number][]): [[number, number], [number, number]] | null`
- `geojson.ts`
  - `daysToFeatureCollection(days: TripDayLocation[]): GeoJSON.FeatureCollection`
- `routing.ts`
  - `fetchRoadRoutes(days: TripDayLocation[]): Promise<RouteSegment[]>` (OSRM + graceful approximate fallback)

## Map Layer (`frontend/map/`)
- `MapCamera.ts`
  - `flyToDay(map, coord: [number, number], opts?): void`
  - `fitTripBounds(map, coords: [number, number][]): void`
- `RouteLayer.tsx`
  - Props: `{ map: MapLibreMap; segments: RouteSegment[]; activeDay?: number }`
- `DestinationMarkers.tsx`
  - Props: `{ map: MapLibreMap; days: TripDayLocation[]; activeDay: number | null; onSelectDay: (day: number) => void }`
- `MapView.tsx`
  - Props: `{ trip: TripMapData; activeDay: number | null; onSelectDay: (day: number) => void; onProjectActive?: (pt: { x: number; y: number; visible: boolean }) => void }`

## Three.js Layer (`frontend/three/`)
- `HeroAnimation.ts`
  - State machine & timing helpers for `idle`, `thinking`, `walking`, `celebrating`, `exploring`.
- `HeroCharacter.tsx`
  - Props: `{ x: number; y: number; visible: boolean; state: HeroState; modelUrl?: string }`
  - Renders transparent overlay anchored to `map.project([lng, lat])`; degrades cleanly if WebGL is unavailable.
- `Globe.tsx`
  - Props: `{ focusCoord?: [number, number]; onReady?: () => void }`
- `DestinationScene.tsx`
  - Props: `{ scene: DestinationSceneSpec; onClose: () => void }`
  - Always displays `Illustrative 3D preview` badge when `scene.is_illustrative === true`.
