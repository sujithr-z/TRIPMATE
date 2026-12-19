# Feature Specification: MapLibre & Three.js Dual-Engine Experience

**Feature Branch**: `002-maplibre-threejs-engine`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "Use MapLibre GL JS as the geographic engine and Three.js as the cinematic 3D engine working together with separate responsibilities. MapLibre owns geography, maps, real road routes, markers, and navigation; Three.js owns the 3D globe, Hero character (idle, thinking, walking, celebrating, exploring), and destination scenes. Synchronize Hero's position with map coordinates on move/zoom/rotate/pitch. Support responsive mobile and desktop layouts."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Accurate Geographic Map with Real Road Routes (Priority: P1)

When a traveller receives an itinerary with day-by-day coordinates (for example: Day 1 Kochi, Day 2 Varkala, Day 3 Alleppey), the app displays an interactive geographic map with destination markers, real road routes between stops (not straight lines), distance estimates, and smooth camera fly-to navigation when switching days.

**Why this priority**: Accurate geography and real road routes are the foundation that separates TripMate from a static mockup.

**Independent Test**: Load a 3-day Kerala itinerary on the map view. Verify all 3 destination markers appear at their real coordinates, routes follow roads between stops, and selecting Day 2 smoothly flies the camera to Varkala.

**Acceptance Scenarios**:

1. **Given** an itinerary containing ordered days with geographic coordinates, **When** the map view loads, **Then** the map renders markers for every day and displays road-based routes connecting consecutive stops.
2. **Given** the map view is displaying all days, **When** the traveller selects Day 2, **Then** the map camera smoothly flies to Day 2's location and opens the corresponding destination details panel.
3. **Given** the routing service is temporarily unavailable, **When** the map attempts to load a route, **Then** the app gracefully falls back to a clearly marked approximate path without crashing the map.

---

### User Story 2 - Synchronized Animated Hero Character on the Map (Priority: P1)

The Hero travel buddy appears as an animated companion anchored to the active destination's geographic coordinates on the map. Hero transitions between states (`idle`, `thinking`, `walking`, `celebrating`, `exploring`) and stays accurately pinned to its destination whenever the traveller pans, zooms, rotates, or pitches the map.

**Why this priority**: Hero's live presence on the real map gives TripMate its signature gamified, travel-game feel.

**Independent Test**: Open a trip on the map, pan/zoom/rotate the map, and verify Hero stays anchored to the active day's coordinate. Switch from Day 1 to Day 2 and verify Hero transitions to the Day 2 marker with a movement/reaction animation.

**Acceptance Scenarios**:

1. **Given** an itinerary is being generated, **When** the planning state is active, **Then** Hero displays a `thinking` animation.
2. **Given** the itinerary finishes loading, **When** the map opens, **Then** Hero plays a `celebrating` animation at the Day 1 coordinate and then settles into `idle`.
3. **Given** Hero is anchored to a destination marker, **When** the user pans, zooms, rotates, or tilts the map, **Then** Hero's screen position updates continuously to stay aligned with that geographic coordinate.

---

### User Story 3 - Interactive 3D Globe & Destination Exploration Scene (Priority: P2)

On the home screen, travellers interact with a rotating 3D globe that focuses toward the requested destination when planning begins. From any day's details panel, selecting the **3D** action transitions into an immersive destination scene (starting with one polished showcase destination such as Varkala) with interactive camera controls and clearly labeled illustrative content where applicable.

**Why this priority**: Delivers TripMate's differentiating cinematic 3D experience without blocking core map and itinerary accuracy.

**Independent Test**: Request a trip from the home globe view and verify the globe animates toward the destination. Open the Day Details panel and trigger the 3D view to confirm the interactive destination scene loads with orbit/zoom controls and an illustrative label if non-photogrammetric.

**Acceptance Scenarios**:

1. **Given** the traveller is on the home screen, **When** they submit a destination, **Then** the 3D globe rotates/zooms toward the requested region before transitioning to the map view.
2. **Given** the traveller is viewing a day's details panel, **When** they select the 3D action, **Then** an interactive 3D destination scene opens with touch/mouse rotate and zoom controls and a clear button to return to the map.
3. **Given** a 3D scene is stylized or illustrative rather than a verified reconstruction, **When** it renders, **Then** the UI displays a clear `Illustrative 3D preview` badge.

---

### User Story 4 - Shared Responsive Mobile & Desktop Experience (Priority: P3)

Both mobile and desktop viewports share the same itinerary data, map engine, and 3D companion while adapting layout cleanly: full-screen map with bottom-sheet details and compact menu on mobile; large interactive map with persistent left sidebar, floating chat, and right-side destination panel on desktop.

**Why this priority**: Ensures consistent quality across phones and desktop browsers using a single codebase.

**Independent Test**: Open the same itinerary at a mobile viewport (390px) and desktop viewport (1280px). Verify both display the identical trip stops, routes, and Hero position with appropriate panel layouts.

**Acceptance Scenarios**:

1. **Given** a mobile viewport (< 768px), **When** the traveller taps a destination marker, **Then** day details open in a bottom-sheet overlay without obscuring navigation back to the map.
2. **Given** a desktop viewport (>= 1024px), **When** the map view loads, **Then** the left navigation sidebar, central map, and right destination details panel are visible simultaneously.

---

### Edge Cases

- **Missing or invalid coordinates**: If a stop lacks valid latitude/longitude bounds, skip placing a broken marker and log a clean warning while keeping valid stops visible.
- **Reduced motion preference**: Respect `prefers-reduced-motion` by minimizing camera fly animations and Hero bounce effects.
- **WebGL unavailable**: If 3D rendering fails or WebGL is unavailable on a device, degrade gracefully to the 2D interactive map or Hero illustration so the user can still plan and browse their trip.
- **Off-screen anchored Hero**: When the active destination is panned outside the visible map viewport, hide or smoothly clamp Hero without overflowing the layout.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST maintain a clear separation of responsibilities: the geographic map engine owns coordinates, tiles, road routes, markers, and camera navigation; the 3D engine owns the home globe, Hero character animations, and destination scenes; the AI backend supplies structured itinerary content.
- **FR-002**: System MUST render destination markers from backend-provided `[longitude, latitude]` coordinates matching the shared trip itinerary object.
- **FR-003**: System MUST fetch real road routes between consecutive day stops (via a routing provider) and display distance/duration summaries alongside the route geometry.
- **FR-004**: System MUST animate the map camera smoothly when selecting a day stop, fitting route bounds, or returning to trip overview.
- **FR-005**: System MUST synchronize the Hero character's screen position to the active destination's geographic coordinates whenever the map moves, zooms, rotates, or pitches.
- **FR-006**: Hero MUST support distinct visual animation states: `idle`, `thinking`, `walking`, `celebrating`, and `exploring`.
- **FR-007**: System MUST provide an interactive 3D destination view accessible from the day details panel, clearly labeling illustrative scenes as non-photogrammetric previews.
- **FR-008**: Both mobile and desktop viewports MUST share the same trip state, map engine, and coordinate system while adapting navigation and detail panels responsively.
- **FR-009**: If routing or WebGL 3D fails, the UI MUST degrade gracefully without blocking itinerary viewing.

### Key Entities

- **TripMapData**: `trip_id`, `destination`, `days[]` — shared contract consumed by both the geographic map engine and the 3D engine.
- **TripDayLocation**: `day`, `place`, `coordinates` (`[longitude, latitude]`), optional `route_distance_km` and `route_duration_min`.
- **HeroState**: `'idle' | 'thinking' | 'walking' | 'celebrating' | 'exploring'`, plus active `day` / `coordinates`.
- **DestinationScene**: `destination_id`, `title`, `is_illustrative`, `viewpoints[]`, optional `asset_url`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of itinerary days with valid coordinates render at their accurate geographic positions with road-based routes between consecutive stops.
- **SC-002**: Hero remains visually anchored to the active destination coordinate during pan, zoom, rotation, and pitch interactions without noticeable drift.
- **SC-003**: Switching between Day 1, Day 2, and Day 3 smoothly flies the camera, updates Hero's location/state, and opens the matching destination panel.
- **SC-004**: When WebGL or routing services fail, users can still browse 100% of their itinerary details with zero application crashes.
- **SC-005**: Mobile (390px) and desktop (1280px) viewports render the same itinerary cleanly with zero horizontal overflow.

## Assumptions

- OpenStreetMap-compatible vector tiles and a supported routing provider (e.g., OSRM or Amazon Location Routes) are used within their respective usage policies.
- First 3D destination showcase focuses on a single polished coastal scene (e.g., Varkala) rather than attempting photorealistic reconstruction of every destination in MVP.
- Prototype files in `app/` remain untouched.
