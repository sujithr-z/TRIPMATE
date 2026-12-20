<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## TripMate architecture
- Trips are rows in the `trips` table and are read and written only by server functions in `src/lib/trips.functions.ts` (helpers in `trips.server.ts`) with the admin client; the table has no browser access. Why: there are no accounts, so a trip is reachable only through its unguessable link.
- The browser keeps only a list of recently opened trip ids (`src/lib/recent-trips.ts`), never trip data. Why: trip data must persist in the backend.
- The trip shape, day colours and distance maths live in `src/lib/trip.ts` and are shared by server and client; the AI's JSON schema in `trips.server.ts` must match `planSchema`. Why: one source of truth for validation.
- The map (`src/components/TripMap.tsx`, MapLibre) is loaded with `React.lazy` inside `<ClientOnly>` and never imported statically from a route. Why: it needs the browser and breaks server rendering.
- Map canvas colours are hex values in `src/lib/trip.ts` mirroring the `--day-*` tokens in `src/styles.css`; keep both in step. Why: the map canvas cannot read CSS tokens.
