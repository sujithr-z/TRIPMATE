# TripMate UI redesign audit

## Existing foundation

- Next.js 15 App Router frontend with TypeScript and Tailwind.
- MapLibre route map with MapTiler styles, animated route playback, destination markers, and day selection.
- Cesium terrain/cinematic map mode and Three.js destination scenes with existing GLB assets for Kochi, Varkala, and Alleppey.
- AI planner flow with loading, follow-up questions, real API integration, and local fallback handling.
- Reusable `Sidebar`, `DayDetailsPanel`, route controls, map mode switcher, hero mascot, and planning sequence components.

## Reused as-is

The API layer, planner state machine, map lifecycle, route calculations, route playback hook, Cesium/MapLibre engines, Three.js scenes, and destination model assets are preserved. This avoids turning the redesign into a disconnected visual prototype.

## Redesigned

- Shared color tokens now follow the reference: warm cream `#FAEBDD`, soft ivory `#FFF4E7`, card beige `#F8E8D9`, deep charcoal `#292124`, midnight `#06101F`, deep plum `#27161E`, purple `#6935A5`, blue `#3187D7`, green `#56A66B`, and gold `#D6A35B`.
- Sidebar now follows the reference desktop shell: compact brand lockup, grouped journey navigation, active purple route, AI status card, and traveller profile.
- Day details panel now uses the reference's image-forward cream card hierarchy, rounded geometry, softer depth, and purple primary action language.
- Global CSS adds reusable glass surfaces, reduced-motion handling, consistent shadows, and mobile map control spacing.

## Missing / future work

- The supplied reference contains photographic destination imagery and a mascot illustration language; the current repository has only a small set of local hero/mascot images. Existing assets are retained, but a final visual pass should add approved production imagery rather than inventing or duplicating assets.
- No Figma or Canva MCP/plugin server is available in this session. The design system is therefore implemented directly in the production frontend; no claim is made that a Figma or Canva file was created.
- Booking, weather, and saved-place screens should be connected to their APIs as those backend capabilities become available.
