# Implementation Plan: MapLibre & Three.js Dual-Engine Experience

**Branch**: `002-maplibre-threejs-engine` | **Date**: 2026-12-19 | **Spec**: [spec.md](./spec.md)

## Summary

Separate TripMate's frontend rendering into two focused engines coordinated by a shared `TripMapData` contract:
- **MapLibre GL JS** (`frontend/map/` + `frontend/geography/`) owns maps, OpenStreetMap-compatible tiles, real road routes (OSRM with fallback), markers, and camera navigation.
- **Three.js** (`frontend/three/`) owns the interactive 3D globe, Hero character animations (`idle`, `thinking`, `walking`, `celebrating`, `exploring`) synchronized via `map.project()`, and the illustrative **Varkala** 3D destination showcase scene.

## Technical Context

**Language/Version**: TypeScript 5.x (Next.js 15 / React 19)

**Primary Dependencies**: `maplibre-gl`, `three`, `@types/three`, `framer-motion`, `vitest`

**Storage**: Shared client state (no backend schema changes required for MVP)

**Testing**: Vitest unit tests for `frontend/geography/` (`coordinates.ts`, `geojson.ts`, `routing.ts`) + `tsc --noEmit` + `npm run build`

**Target Platform**: Mobile-first responsive web browser (desktop sidebar + map + right panel; mobile full-screen map + bottom sheet)

**Constraints**: Zero secrets in code; keep `app/` prototype intact; graceful fallback if routing or WebGL fails; label stylized 3D scenes as illustrative.

## Constitution Check

- **I. Simplicity First**: PASS — Transparent overlay synced via `map.project()` avoids shared-WebGL-context complexity in MVP.
- **II. Prototype as Visual Reference**: PASS — `app/` stays untouched.
- **III. Mobile-First & Theme Parity**: PASS — Responsive desktop/mobile layouts with `prefers-reduced-motion` support.
- **IV. Security & No Secrets in Code**: PASS — Tile/style URLs use env vars; zero hardcoded keys.
- **V. Test Every Feature**: PASS — Unit tests for coordinates, GeoJSON, and routing fallback.
- **VI. Architecture Fidelity**: PASS — Matches `docs/architecture.md` frontend stack (Next.js, MapLibre GL JS, Three.js, Framer Motion).

## Project Structure

```text
frontend/
├── app/
│   ├── page.tsx
│   ├── planner/
│   └── trip/[tripId]/          # Shared MapLibre + Three.js trip view
├── components/
│   ├── navigation/
│   ├── chatbot/
│   ├── itinerary/
│   └── destination/
├── map/
│   ├── MapView.tsx
│   ├── RouteLayer.tsx
│   ├── DestinationMarkers.tsx
│   └── MapCamera.ts
├── three/
│   ├── Globe.tsx
│   ├── HeroCharacter.tsx
│   ├── HeroAnimation.ts
│   └── DestinationScene.tsx
├── geography/
│   ├── coordinates.ts
│   ├── routing.ts
│   └── geojson.ts
└── tests/
    └── geography.test.ts
```

## Complexity Tracking

No constitution violations to justify.
