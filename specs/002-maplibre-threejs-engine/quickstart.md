# Quickstart Validation Guide: MapLibre + Three.js

## Install Dependencies
```powershell
cd D:\TRIPMATE\frontend
npm install maplibre-gl three @types/three
```

## Verify
1. Run `npx tsc --noEmit` — zero TypeScript errors.
2. Run `npm test` — coordinate validation, GeoJSON builders, and routing fallback unit tests pass.
3. Run `npm run dev` and open `/trip/demo` (or `/planner`):
   - Confirm MapLibre renders Kerala day markers (`Kochi`, `Varkala`, `Alleppey`) at real coordinates.
   - Confirm road route renders with distance/duration (or approximate fallback if offline).
   - Pan, zoom, rotate, and pitch the map — confirm Hero stays anchored via `map.project()`.
   - Click **3D** on Varkala — confirm the interactive scene opens with orbit/zoom and the **`Illustrative 3D preview`** badge.
