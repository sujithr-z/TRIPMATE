---
trigger: always_on
---

# TripMate Integration & Quality Rules

## 1. One Canonical User Journey (No Disconnected Prototypes)
- Before building a new screen or variant, connect it to the real primary user flow rather than leaving duplicate routes (e.g., static mock vs. real MapLibre view).
- Keep backend and frontend data contracts strictly aligned (for example, any map view consuming `[lng, lat]` coordinates must have matching validated coordinates in the backend schema).

## 2. Never Mask Errors With Silent Fallbacks
- Do NOT silently substitute hardcoded demo data when an API call fails in production paths.
- Gate mock/fallback data strictly behind explicit flags (e.g., `NEXT_PUBLIC_USE_FALLBACK_PLANS=true`). Real failures must display a clear error state with a Retry action.

## 3. Honest Reporting & Labeling
- Distinguish real integrations, stylized/illustrative previews, HTML overlays, and full WebGL/GLB models accurately in code comments, UI badges, and final reports.
- Do not claim runtime/visual verification when only source inspection, mocked tests, or type-checking ran.

## 4. MapLibre & Three.js Lifecycle Hygiene
- **Networking**: External calls (OSRM, geocoding, weather) must use explicit timeouts (`AbortController`).
- **Map updates**: Update existing MapLibre markers/sources incrementally instead of tearing down and recreating them on every state change; ensure map refreshes when trip data changes even if `trip_id` is unchanged.
- **WebGL cleanup & resize**: Handle container resizing (`ResizeObserver`) and dispose all Three.js geometries, materials, textures, and renderers on unmount.
