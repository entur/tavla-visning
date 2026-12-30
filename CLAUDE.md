# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Keeping This File Up to Date

**Treat `CLAUDE.md` as part of the change, not an afterthought.** When a change touches something documented here, update this file in the same PR. Concretely, update it when you:

- Add, rename, or move a **path alias** (keep in sync with `vite.config.ts` and `tsconfig.app.json`) → update **Path Aliases**
- Add or remove a **GraphQL endpoint** in `src/Shared/assets/env.ts` → update **GraphQL**
- Change a **real-time interval** (polling, heartbeat, SSE, daily reload) → update **Real-Time Mechanisms**
- Add a **display scenario** under `src/Board/scenarios/` or change the **data flow** → update **Architecture**
- Move or rename a **key file** listed under **Key Files** (verify the link still resolves)
- Change **tooling, commands, or build setup** (Biome, husky, codegen, legacy targets, deploy) → update **Commands** / **Build Notes**
- Change **code-style or styling conventions** (lint rules, theming, font scaling) → update **Code Style** / **Styling**

When something documented here moves, the cheapest verification is to check that every linked path under **Key Files** still exists. Keep `README.md` in sync too — it links here and shares the onboarding steps.

## Project Overview

Tavla Visning is a real-time public transport departure board display system for Entur (Norway). It's a Vite + React migration from a legacy Next.js implementation, optimized for lightweight rendering on display screens.

## Commands

```bash
pnpm dev          # Start Vite dev server (localhost:5173)
pnpm build        # TypeScript check + production build
pnpm preview      # Preview the production build locally
pnpm lint         # Biome check: lint + formatting + import order (what CI runs)
pnpm fix          # Biome check --write: auto-fix formatting, imports and safe lint fixes
pnpm format       # Biome format check only (no writes)
pnpm codegen      # Regenerate GraphQL types from schema
pnpm test         # Run the vitest suite once
pnpm test:watch   # Run vitest in watch mode
pnpm smoketest    # BrowserStack smoketest against a deployed URL (see README.md)
```

CI (`pr-check.yml`) runs `pnpm lint`, so unformatted code, unsorted imports and error-level lint rules fail the PR. Warn-level rules (`noUnusedVariables`, `noUnusedImports`, `noUnusedFunctionParameters`, `useExhaustiveDependencies`, `noConsole`) are only printed — `biome check` exits 0 on warnings, same as in tavla — so don't rely on CI to catch them. Pre-commit (husky + lint-staged) runs `biome check --write` on **staged files only** — it never touches files you haven't staged.

Scripts, lint-staged config and JS/TS lint rules mirror the `tavla` repo (`entur/tavla`, `tavla/biome.json` + `tavla/package.json`) — keep them in sync. Three deliberate differences: formatting stays tavla-visning's own (tabs, 100-char lines, vs. tavla's 4 spaces/80); the CSS linter is off, since the CSS carries Chrome 49 fallbacks (duplicate properties, `!important`, legacy syntax) that Biome's CSS rules flag; and generated GraphQL code is formatted rather than excluded — `codegen.ts` has an `afterAllFileWrite` hook running `biome format --write` on the files codegen writes (`src/graphql/index.ts`, `src/types/graphql-*.ts`), and an `overrides` entry in `biome.json` turns off the linter and import sorting for those files, so they're only formatted, never linted.

`biome.json`'s `$schema` is pinned to the installed `@biomejs/biome` version in `package.json` — bump both together. If Biome complains the schema version doesn't match, your `node_modules` is probably stale — run `pnpm install`. `.vscode/settings.json` (tracked) sets Biome as the default formatter with format-on-save for every file type, but Biome itself only acts on what `biome.json`'s `files.includes` covers (ts/tsx/js/jsx/css) — other types (json, md, yml, …) get no formatting on save.

## Local Development Requirement

**You must run the legacy Tavla database locally** (from the original Next.js repo) before this app will function. The app fetches board configurations from `localhost:3000`. Navigate to `localhost:5173/[boardId]` with a UUID from that database to test a board.

## Architecture

### Data Flow

```
URL (boardId) → Page.tsx
  → useGetBoard()     fetches BoardDB config from localhost:3000
  → Board component   maps tiles to SingleTile / CombinedTile
  → useTileData()     fetches departures via GraphQL (SWR, 30s polling)
  → BoardTile         renders header + table + situations
```

### Direct Stop Links

`src/main.tsx` routes `/stop/:nsrId` (quay or stop place NSR id) to [`src/StopPage.tsx`](src/StopPage.tsx) instead of `Page.tsx`. It builds a synthetic single-tile `BoardDB` directly from the NSR id in the URL, skips `useGetBoard()`/`useRefresh()` entirely (there's no board config to fetch or subscribe to), but still runs `useHeartbeat()` (flagged as a direct link) and `useReloadDaily()`.

### Key Display Scenarios (`src/Board/scenarios/`)

- **Board** — responsive grid of tiles; font size scales with tile count
- **SingleTile** — one stop place or set of quays
- **CombinedTile** — multiple stops merged into one display
- **Table** — column-based departure list using `DeparturesContext`

`TileDB.viewMode` (`src/Shared/types/db-types/boards.ts`) selects an alternate layout for a
`SingleTile`; unset or `'default'` falls back to the default table. Currently supported:

- **`expandNextDeparture`** — renders the soonest departure as a large hero row
  (`ExpandedNextDeparture`, `src/Board/scenarios/Table/components/ExpandedNextDeparture/`) above the
  normal `Table`, which then only lists the remaining departures. `BoardTile`
  (`src/Board/components/BoardTile/index.tsx`) owns the split between hero and table. Not wired up
  for `CombinedTile`. Add new modes to the `TileViewMode` union and branch on them in `BoardTile`.
  The hero shows the platform/track (labelled «Plattform»/«Spor» via `getPlatformLabel()`) when the
  tile has the `platform` column, and uses a smaller font when `tileCount` from `BoardContext` is
  above 2 (board-wide count, not the tile's own size).

### Board Layout Selection

`BoardDB.layout` (`src/Shared/types/db-types/boards.ts`) selects how a board's tiles are arranged:
`'auto' | 'horizontal' | 'vertical' | 'highlight' | 'grid'`; unset behaves like `'auto'`.
`BoardLayout` (`src/Board/scenarios/Board/components/BoardLayout.tsx`) is the selector `Board`
(`src/Board/scenarios/Board/index.tsx`) renders tiles through instead of going straight to a layout
component. It composes four sibling components in the same folder:

- **`AutoLayout`** — the original CSS Grid layout (with a flex fallback for browsers without grid
  support), font size scales with tile count
- **`LinearLayout`** — tiles in a single row (`horizontal`) or column (`vertical`), parameterized by
  `direction`. In a column, tiles shrink to their content (`max-h-content`) in modern browsers; in
  browsers without CSS Grid (Chrome 49) `LEGACY_ABSOLUTE_FALLBACK` instead absolutely positions each
  tile to fill its slot, since those browsers neither resolve percentage heights inside flex items nor
  compute `fit-content` correctly (tiles then share the height equally). Grid support is only used
  for detection — the layout itself is flexbox
- **`HighlightLayout`** — one enlarged tile (always the first tile in `BoardDB.tiles`, in board
  order — admin controls which tile is "first") plus the rest stacked in a column; built by nesting
  `LinearLayout`
- **`GridLayout`** — a 2×2 grid built with `flex-wrap`, not CSS grid

Each non-auto layout is only valid for a specific tile-count range, enforced by `isValidLayout` in
`BoardLayout.tsx`: `highlight` only at 3–4 tiles, `grid` only at exactly 4, and any layout falls back
to `AutoLayout` once there are 5 or more tiles (regardless of what was requested) or if the
requested layout isn't valid for the current tile count. These bounds are structural, not an
arbitrary product choice — a 2×2 grid only makes sense with 4 tiles, and `highlight` needs at least
2 other tiles to stack — so tavla-admin's layout picker enforcing the same bounds isn't duplicated
business logic that could drift independently; both sides are just reflecting what each layout is.
Add a new layout by adding a variant to the `LayoutMode` union, a new sibling component, a case in
`BoardLayout`'s switch, and (if it has tile-count constraints) a branch in `isValidLayout`.

### Real-Time Mechanisms

- **30s polling** via SWR in `useQuery` for departure data
- **`useRefresh()`** — long-polling `fetch` loop against the backend's `/subscribe/:boardId` endpoint for board config changes (not SSE/`EventSource`); re-issues the request after each response, with a 10s retry backoff on error
- **`useHeartbeat()`** — sends keep-alive every 60s for analytics; the response also carries the backend's current time, used to sync a local clock offset (`src/Shared/utils/serverTime.ts`) so the displayed clock and departure times stay correct even when the display hardware's own system clock is wrong. Skipped for preview boards, when shown via preview mode (`?isPreview=true`), or when `isHeartbeatDisabled()` (`src/Shared/utils/disableHeartbeat.ts`) is true — visit any board/stop URL with `?disableHeartbeat=true` once to turn heartbeat off for that browser (persisted in `localStorage`) until `?disableHeartbeat=false` turns it back on; use this when opening a real `vis-tavla.entur.no`/`vis-tavla.dev.entur.no` URL (this app's own domain, not the `tavla.entur.no` admin app) to check on production data so it doesn't get counted as an active viewer; the flag is per-origin, so it applies to every board/stop URL on the same domain but not across `vis-tavla.entur.no`, `.dev.`, and `.staging.` separately
- **24h reload** — `useReloadDaily()` (`src/Shared/hooks/useReloadDaily.ts`), called from both `Page.tsx` and `StopPage.tsx`, forces a full page refresh daily
- **Offline log queue** — `reportError`/`reportSuccess` (`src/Shared/utils/report.ts`) queue failed log POSTs in `localStorage` (`src/Shared/utils/logQueue.ts`) with a `getServerNow()` timestamp; the queue flushes automatically on the browser's `online` event, and entries older than 15 minutes are discarded silently
- **Tile fetch state + cached-data banner** — each tile hook in `useTileData.ts` returns a `fetchState: TileFetchState`, a discriminated union on `status`: `loading` (first fetch in flight), `failed` (never had data; `error` is optional since a successful fetch with no stop place/quay also lands here), `fresh`, `stale` (fetch failed, showing cached departures — may be zero if the stop never had any), and `expired` (fetch failed and every cached departure has passed). `getTileFetchState()` is the only place this logic lives and is unit-tested; `BoardTile` (`src/Board/components/BoardTile/index.tsx`) just switches on `status` (`failed`/`expired` → `DataFetchingFailed` error screen, `stale` → `HasFetchErrorContext` true). `lastUpdated` comes from `fetchedAt`, which `useQuery`/`useQueries` stamp in the fetcher and SWR caches together with the data, so it's set in the same render as the data and survives remounts (a combined tile uses the oldest of its two query groups). `SingleTile`/`CombinedTile` report a `TileCacheStatus` (`{ status: 'stale' | 'expired', lastUpdated }` from `getCacheStatus(fetchState)`, or `null` when not showing cached data) upward to `Board` via `useReportCacheStatus()` / `onCacheStatusChange`. `Board` shows the banner once the oldest `lastUpdated` among these is at least 2 minutes old (`CACHE_INFO_MESSAGE_THRESHOLD_MINUTES` in `Board/index.tsx`) — deliberately including `expired`, so the banner keeps showing alongside the error screen

### GraphQL

Three endpoints configured in `src/Shared/assets/env.ts`:
- `journey-planner` — departures (default)
- `mobility` — scooters/bikes
- `vehicles` — vehicle tracking

Query using typed document nodes from codegen:

```typescript
import { buildEstimatedCallFilters } from '@/Board/hooks/useTileData'
import { GetQuayQuery } from '@/graphql'
import { useQuery } from '@/Shared/hooks/useQuery'
import type { TDepartureFragment } from '@/types/graphql-operations'

const { data, isLoading } = useQuery(
  GetQuayQuery,
  { quayId: 'NSR:Quay:123', filters: buildEstimatedCallFilters(['RUT:Line:1']) },
  { poll: true, endpoint: 'journey-planner' }
)
```

Line/mode filtering uses Entur's `filters: [EstimatedCallFilterInput!]` argument on `estimatedCalls` (the older `whiteListed`/`whiteListedModes` args are deprecated server-side). `buildEstimatedCallFilters()` in `useTileData.ts` builds this from `whitelistedLines`/`whitelistedModes` — lines and modes go in separate `select` entries so they're OR'd, not AND'd.

Fragments in `src/graphql/fragments/`, queries in `src/graphql/queries/` (note: this is top-level `src/graphql/`, not under `src/Shared/` — reached via the `@/` alias as `@/graphql`). After editing `.graphql` files, run `pnpm codegen` and update `docs/EXPLORER_LINKS.md` with new Explorer link by re-running the same Python script logic used to create it: merge each query with its fragments recursively, URL-encode as `query`+`operationName`+`variables` parameters, and write the updated file.

Codegen writes schema types to `src/types/graphql-schema.ts` and operation/fragment types (e.g. `TDepartureFragment`) to a separate `src/types/graphql-operations.ts` — kept apart to avoid duplicate-identifier clashes between the `typescript` and `typescript-operations` plugins.

### Service Alert (Situation) Handling

Situations must be deduplicated across quays/lines. Use `combineSituations()` and `getAccumulatedTileSituations()` from `src/Board/scenarios/Board/utils.ts`. Situations cycle via `useCycler()`.

### Board Language (i18n)

Boards support Norwegian (default) and English display via `board.language`
(`BoardDB['language']`, `'nb' | 'en'`). Threaded through `BoardContext`
(`src/Board/context.ts`) so any component can read it via `useBoardContext()`.

- Page language (WCAG 3.1.1): `PageWrapper` takes a `language` prop and sets
  `document.documentElement.lang` from it (default `'nb'`, matching
  `index.html`). Both `Page.tsx` and `StopPage.tsx` pass `board.language`
  (the synthetic stop board is hard-coded to `'nb'` for now).
- Column headers and UI text: `getColumnLabel()` / `getUiLabel()` in
  `src/Shared/utils/translations.ts` — the single lookup table for all
  board-language strings.
- Situations: `getSituationText()` in `TileSituations.tsx` prefers the
  board's language, falls back to Norwegian, then whatever's first in the
  API response.
- Dates: `getDate()` in `src/Shared/utils/time.ts` takes a `language`
  param — `en-US` locale (`"July 14"`) vs `no-NB` (`"14. juli"`).
- Transport mode names: `transportModeNames()` in `src/utils/transportMode.ts`
  also takes `language`.

New board-language strings go in `translations.ts`, not inline — keeps
everything in one place.

## Path Aliases

Always use aliases for cross-module imports — never relative paths with `../`/`../../`; a same-folder `./` import is fine. Aliases are defined in `tsconfig.app.json` and mirrored in `vite.config.ts` / `vitest.config.ts`:

```
@/          → src/
@shared/    → src/Shared/
@board/     → src/Board/
@components/ → src/Shared/components/
@hooks/     → src/Shared/hooks/
@utils/     → src/Shared/utils/
@styles/    → src/styles/
@assets/    → src/Shared/assets/
```

There is no dedicated `@types` alias — `@types/*` used to point at `src/Shared/types/*`, but TypeScript treats the literal path-alias name `@types` specially (it collides with the `node_modules/@types/*` convention for ambient type packages), so any import through it failed with `TS6137: Cannot import type declaration files`. Nothing used it, and it was removed; import `src/Shared/types/*` content via `@/Shared/types/*` instead (or `@shared/types/*`).

There is no dedicated `@graphql` alias for app code either — GraphQL fragments/queries live at top-level `src/graphql/` and are imported via `@/graphql` (see **GraphQL** below). A stale `@graphql` → `src/Shared/graphql/` alias used to exist in `vite.config.ts`, pointing at a directory that doesn't exist; it was unused and has been removed.

There is also no `@src` alias — it was a duplicate of `@/` and has been removed.

## Code Style

- Biome for lint + format (no ESLint, no Prettier); generated GraphQL files are formatted but not linted
- Single quotes, semicolons only when needed, tab indent, 100-char line width
- `import type` for type-only imports
- Hooks: camelCase with `use` prefix
- Type naming: a leading `T` (e.g. `TSituationFragment`, `TReportType`, `TTransportMode`) marks a type generated by `pnpm codegen` from the GraphQL schema/operations (`src/types/graphql-schema.ts`, `src/types/graphql-operations.ts`) — hand-authored types in app code should not use the `T` prefix (e.g. `DeviationType`, not `TDeviationType`)
- JSDoc on utils: every exported (and non-trivial internal) function under `src/Shared/utils/` (`@utils/`), or in any other `utils`/`utils.ts` file, must have a JSDoc comment — short description, `@param` for each parameter, `@returns`, and `@template` for generic type parameters

Conventions agreed at the developer sync (2026-12-03), shared with the `tavla` admin repo. They apply to new and changed code — don't rewrite existing code just to follow them.

- **Exports:** put `export` on the declaration (`export function X`, `export type Y`), not in an `export { X }` list at the bottom of the file.
- **Functions:** use `function` declarations for components and named functions, not `const X = () => …`. Inline callbacks can stay arrow functions.
- **File names:** name a new component's file after the component (`AutoLayout.tsx`), not `index.tsx`. Rename an existing `index.tsx` when you're working in it anyway.
- **Lists:** prefer `.map` / `.filter` / `.reduce` over `for` loops.
- **Comments:** write code comments in English.
- **Component file order:** imports → constants → props type → main component → helper functions.
- **Imports:** use path aliases instead of relative paths (`../../`) — see **Path Aliases**.
- **`T` prefix:** only codegen-generated types — see the **Type naming** bullet above.

## Commit & PR Title Convention (gitmoji subset)

We squash-merge, so the **PR title** becomes the commit message on `main`. Start PR titles with an emoji and an imperative Norwegian verb. Commits inside a PR are free-form.

| Emoji | When |
|-------|------|
| ✨ | New feature |
| 🐛 | Bug fix |
| 💄 | Visual/CSS changes |
| 🧹 | Refactor/cleanup |
| 🚸 | UX/accessibility improvement |
| 📦 | Dependencies |
| 👷 | CI/CD, build tooling |
| 🔒 | Security |
| 📝 | Docs |
| 📈 | Metrics/telemetry |
| 🤖 | AI, agents, bots (skills, CLAUDE.md, agent instructions) |

## Styling

- Tailwind utility classes only — no CSS modules
- CSS variables for theming: `var(--main-background-color)`, `var(--main-text-color)` (see `src/styles/globals.css`)
- Data attributes control theme: `data-theme="dark|light"`, `data-transport-palette="default|blue-bus|green-bus|atb|fram|svipper|reis|brakar"`
- Font scaling via `getFontScale()` from `src/Board/scenarios/Board/utils.ts` with `text-em-*` classes

## Key Files

- [`src/main.tsx`](src/main.tsx) — app bootstrap; routes `/stop/:nsrId` to `StopPage`, everything else to `Page`
- [`src/Page.tsx`](src/Page.tsx) — board-by-id entry component, theme application
- [`src/StopPage.tsx`](src/StopPage.tsx) — direct-link entry component for `/stop/:nsrId`, builds a synthetic board from the NSR id instead of fetching one
- [`src/Shared/hooks/useReloadDaily.ts`](src/Shared/hooks/useReloadDaily.ts) — 24h full-page reload, used by both `Page.tsx` and `StopPage.tsx`
- [`src/Board/scenarios/Board/index.tsx`](src/Board/scenarios/Board/index.tsx) — grid layout, tile type selection
- [`src/Board/scenarios/Board/components/BoardLayout.tsx`](src/Board/scenarios/Board/components/BoardLayout.tsx) — selects a board's layout (`BoardDB.layout`) based on the requested layout and tile count
- [`src/Board/hooks/useTileData.ts`](src/Board/hooks/useTileData.ts) — all tile data fetching logic, plus `TileFetchState`/`getTileFetchState()`
- [`src/Shared/hooks/useGetBoard.ts`](src/Shared/hooks/useGetBoard.ts) — fetching board config
- [`src/Shared/hooks/useQuery.ts`](src/Shared/hooks/useQuery.ts) — SWR wrapper for GraphQL
- [`src/Shared/assets/env.ts`](src/Shared/assets/env.ts) — endpoint URLs
- [`src/Shared/types/db-types/boards.ts`](src/Shared/types/db-types/boards.ts) — `BoardDB` and `TileDB` types
- [`src/Shared/utils/translations.ts`](src/Shared/utils/translations.ts) — board-language (nb/en) string lookup table
- [`src/Shared/utils/serverTime.ts`](src/Shared/utils/serverTime.ts) — server clock offset, synced via `useHeartbeat()`; use `getServerNow()` instead of `new Date()`/`Date.now()` anywhere "now" needs to be correct regardless of the display's own system clock
- [`src/Shared/utils/queryParam.ts`](src/Shared/utils/queryParam.ts) — `readBooleanQueryParamValue()`, the shared `true`/`false`/`null` URL query-param reader; also exports `hasPreviewQueryParam()` (`?isPreview=true`, used by `useHeartbeat()`/`useRefresh()`)
- [`src/Shared/utils/disableHeartbeat.ts`](src/Shared/utils/disableHeartbeat.ts) — `isHeartbeatDisabled()`, backing the `?disableHeartbeat=true`/`false` query param (persisted in `localStorage`) that `useHeartbeat()` checks to skip sending heartbeats, for developers checking production data without being counted as an active viewer
- [`src/Shared/utils/logQueue.ts`](src/Shared/utils/logQueue.ts) — offline retry queue for `report.ts`; persists failed log POSTs to `localStorage` and flushes them on the `online` event
- [`src/Board/context.ts`](src/Board/context.ts) — `BoardContext`, carries `isArrivals`, `language` and `tileCount` (1 for combined tiles)
- [`vite.config.ts`](vite.config.ts) — path aliases, legacy browser targets, CSP headers

## Pull Requests

PR-beskrivelser skal skrives på **norsk** og følge malen i [`.github/pull_request_template.md`](.github/pull_request_template.md):

```markdown
### 🥅 Bakgrunn

### ✨ Løsning

-

### 📸 Bilder

| Før   | Etter |
| ----- | ----- |
| bilde | bilde |

### ✅ Sjekkliste

- [ ] Testet i Chrome, Firefox og Safari
- [ ] Testet i BrowserStack
- [ ] Oppdatert dokumentasjon (hvis relevant)


### 🧩 Testing
<fyll inn dersom det forventes testing fra reviewer>
```

Fyll ut **Bakgrunn** og **Løsning**. La **Bilder**-tabellen og **Sjekkliste** stå urørt — disse fylles ut av et menneske.

## Build Notes

Legacy browser support (Chrome 49+ on display hardware) via `@vitejs/plugin-legacy` — ES2015 output with core-js, regenerator-runtime, and whatwg-fetch polyfills. Deployment uses Docker + Helm charts in `helm/tavla-visning/`.
