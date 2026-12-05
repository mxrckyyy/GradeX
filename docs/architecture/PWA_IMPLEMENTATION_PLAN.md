# PWA Implementation Plan — Gradex (Phase 3A Proposal)

> Planning only. No service worker/manifest implementation in this phase.

## Goals
- Installable PWA, offline-first after first load.
- Local data in IndexedDB persists across updates.
- No cloud/auth.

## Manifest (later stage)
- `name`: Gradex
- `short_name`: Gradex
- `description`: "A modern academic grade tracker that helps students organize subjects, monitor grades, and understand academic progress."
- `start_url` / `scope`: `/`
- `display`: `standalone`
- `background_color`: `#090810`
- `theme_color`: `#090810`
- Icons: Gradex-branded set (192/512/maskable), generated in implementation stage.

## Service worker (later stage)
- Use Vite PWA plugin / Workbox (decision at implementation stage).
- Precache app shell (HTML/CSS/JS/icons/fonts as appropriate).
- Runtime: cache-first for static assets; navigation fallback to app shell.
- Do not cache API responses (none). Do not store user data in SW cache.

## Update flow
- Detect waiting SW.
- Show non-intrusive "Update available" UI.
- User confirms refresh to activate new version.
- Ensure DB migrations run safely on next launch.

## Offline behavior
- After install/first load: app opens offline; CRUD/calculations work locally.
- Online only needed for initial load/update delivery (and optional font CDN unless self-hosted).

## Data persistence boundaries
- SW cache != user data.
- IndexedDB survives updates.
- Provide backup export as manual safety net.

## Acceptance criteria (future stage)
- Installable on Android/desktop.
- Offline launch works after first visit.
- Existing local data remains after update.
- No cloud dependency.