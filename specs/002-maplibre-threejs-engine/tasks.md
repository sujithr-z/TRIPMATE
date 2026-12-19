---

description: "Task list for 002-maplibre-threejs-engine implementation"
---

# Tasks: MapLibre & Three.js Dual-Engine Experience

**Input**: Design documents from `/specs/002-maplibre-threejs-engine/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/map-three-bridge.md](./contracts/map-three-bridge.md)

**Tests**: Vitest unit tests for `frontend/geography/`.

## Phase 1: Setup (Dependencies & Config)

- [x] T001 Install `maplibre-gl`, `three`, and `@types/three` in `frontend/package.json`
- [x] T002 [P] Add `NEXT_PUBLIC_MAP_STYLE_URL` and `NEXT_PUBLIC_OSRM_URL` placeholders to `frontend/.env.example`

---

## Phase 2: Geography Foundation (`frontend/geography/`)

- [x] T003 [P] Create coordinate validation & bounds helpers (`isValidCoord`, `getBounds`) in `frontend/geography/coordinates.ts`
- [x] T004 [P] Create GeoJSON builder (`daysToFeatureCollection`) in `frontend/geography/geojson.ts`
- [x] T005 [P] Create road routing helper (`fetchRoadRoutes` via OSRM with approximate fallback) in `frontend/geography/routing.ts`
- [x] T006 Write Vitest unit tests for `coordinates.ts`, `geojson.ts`, and `routing.ts` in `frontend/tests/geography.test.ts`

---

## Phase 3: User Story 1 - Accurate MapLibre Map & Road Routes (Priority: P1) 🎯 MVP

- [x] T007 [P] [US1] Implement `MapCamera.ts` (`flyToDay`, `fitTripBounds`) in `frontend/map/MapCamera.ts`
- [x] T008 [P] [US1] Implement `RouteLayer.tsx` rendering road `LineString` segments and approximate fallback style in `frontend/map/RouteLayer.tsx`
- [x] T009 [P] [US1] Implement `DestinationMarkers.tsx` with clickable color-coded day pins in `frontend/map/DestinationMarkers.tsx`
- [x] T010 [US1] Implement `MapView.tsx` integrating MapLibre GL JS, `RouteLayer`, `DestinationMarkers`, and `onProjectActive` callback in `frontend/map/MapView.tsx`

---

## Phase 4: User Story 2 - Synchronized Hero Character (Priority: P1)

- [x] T011 [P] [US2] Implement `HeroAnimation.ts` state machine (`idle`, `thinking`, `walking`, `celebrating`, `exploring`) in `frontend/three/HeroAnimation.ts`
- [x] T012 [US2] Implement `HeroCharacter.tsx` transparent overlay synced to `map.project([lng, lat])` with WebGL fallback in `frontend/three/HeroCharacter.tsx`

---

## Phase 5: User Story 3 - 3D Globe & Varkala Destination Scene (Priority: P2)

- [x] T013 [P] [US3] Implement `Globe.tsx` interactive Three.js Earth globe focusing toward selected destination in `frontend/three/Globe.tsx`
- [x] T014 [US3] Implement `DestinationScene.tsx` polished illustrative Varkala coastal 3D scene with OrbitControls and `Illustrative 3D preview` badge in `frontend/three/DestinationScene.tsx`

---

## Phase 6: User Story 4 - Shared Responsive Trip View (Priority: P3)

- [x] T015 [US4] Build shared trip route `frontend/app/trip/[tripId]/page.tsx` combining `MapView`, `HeroCharacter`, `DayDetailsPanel`, and `DestinationScene` (desktop side panel + mobile bottom sheet)
- [x] T016 [US4] Run `npx tsc --noEmit`, `npm test`, and `npm run build` in `frontend/` and verify `app/` prototype remains untouched
