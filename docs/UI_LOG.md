# TripMate UI log

## Phase 1 - app/js DONE
- Found app half-migrated: HTML/base.css/hero.css were the new teal design; JS and home/intro/map/modals CSS were old green; nav.js and home.js were missing.
- hero.js rewritten: SVG mascot, 13 emotions, tap combo (giggle > spin > dizzy), hold = hug, drag, eye follow, idle wave/sleep, `react(task)` for typing/send/date/budget/planning/ready/rain/photos/fav/error, `feed()` flies an item from a card to Hero.
- nav.js (new): cinematic `go(screen)` = letterbox bars + iris wipe with logo flash, parallax, depth push behind sheets.
- home.js (new): banner carousel (swipe + dots), category filter, 2-col cards with heart + plus.
- chat.js / map.js / modals.js / main.js wired to nav + hero reactions; planning stage has step text and progress.

## Phase 2 - app/css DONE
- Rewrote home, intro (logo draws itself, letters rise, Hero hops in), map (planning stage, map, day cards, tour), modals (spring sheet, slide-over page). base.css gets --leaf/--mint/--pale aliases.

## Phase 3 - frontend/ (Next.js) DONE (not yet built or run)
- scripts/sync-ui.mjs copies app/css into app/prototype (runs on predev/prebuild) so the theme has one source.
- layout.tsx: Urbanist + hero.css. components/HeroMascot.tsx: interactive port. components/useCinematic.ts: iris + bars.
- planner/page.tsx: rebuilt on the new design; backend logic (sendChatMessage, saveTrip, selectPlan) kept.

## To verify
- `cd frontend && npm run dev` (check TS errors), open app/Tripmate.html in a browser.
- AppMenu.tsx / DestinationModal.tsx / itinerary pages not restyled yet.
