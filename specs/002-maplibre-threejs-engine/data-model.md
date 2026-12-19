# Data Model: MapLibre & Three.js Dual-Engine

## Entities

### `Coordinates`
Tuple `[longitude, latitude]` in WGS84 (`longitude`: `-180..180`, `latitude`: `-90..90`).

### `TripDayLocation`
- `day`: `number` (1-based index)
- `place`: `string`
- `coordinates`: `Coordinates`
- `color`: `string` (hex pin color)
- `description`: `string`
- `emoji`: `string`

### `TripMapData`
Shared contract passed from backend/state into both MapLibre and Three.js:
- `trip_id`: `string`
- `destination`: `string`
- `days`: `TripDayLocation[]`

### `RouteSegment`
- `from_day`: `number`
- `to_day`: `number`
- `geometry`: GeoJSON `LineString` coordinates (`[lon, lat][]`)
- `distance_km`: `number`
- `duration_min`: `number`
- `approximate`: `boolean` (`false` for real road route, `true` for fallback)

### `HeroState`
`'idle' | 'thinking' | 'walking' | 'celebrating' | 'exploring'`

### `DestinationSceneSpec`
- `destination_id`: `string`
- `title`: `string`
- `is_illustrative`: `boolean`
- `coordinates`: `Coordinates`
- `viewpoints`: `{ id: string; label: string; position: [number, number, number]; target: [number, number, number] }[]`
