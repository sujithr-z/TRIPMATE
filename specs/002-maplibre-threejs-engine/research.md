# Phase 0 Research: MapLibre GL JS + Three.js Dual-Engine

## 1. Geographic Engine (MapLibre GL JS)
- **Decision**: Use `maplibre-gl` with OpenStreetMap-compatible vector/raster style tiles (configurable via `NEXT_PUBLIC_MAP_STYLE_URL`, defaulting to a public MapLibre demo/OSM-compatible style).
- **Rationale**: Zero vendor lock-in, full WebGL pitch/bearing/flyTo support, native GeoJSON sources, and `map.project([lng, lat])` for pixel-accurate overlay synchronization.

## 2. Road Routing & Geographic Math
- **Decision**: Use a pluggable routing helper in `frontend/geography/routing.ts` calling **OSRM** (`router.project-osrm.org`) or backend `/api/destinations/route` for real road GeoJSON geometry, distance, and duration. Use graceful straight-line dashed fallback marked `approximate: true` if routing fails.
- **Rationale**: Avoids fake straight-line routes while preventing map crashes when offline or rate-limited.

## 3. MapLibre ↔ Three.js Synchronization
- **Decision**: MVP uses a **transparent overlay** (`pointer-events: none`) synced to MapLibre via `map.project([lng, lat])` on `move`, `zoom`, `rotate`, and `pitch` events.
- **Rationale**: Much simpler and more reliable than sharing a single raw WebGL context on day one; cleanly supports both the current mascot/Three.js GLB Hero character and smooth animation states.

## 4. 3D Destination Exploration
- **Decision**: Build a single polished illustrative showcase scene for **Varkala** (cliffs, ocean shader/plane, palms, interactive POIs, OrbitControls) inside `frontend/three/DestinationScene.tsx` with a visible **`Illustrative 3D preview`** badge.
- **Rationale**: Delivers the wow factor cleanly without distracting from core map accuracy or requiring heavy photogrammetry infrastructure in MVP.
