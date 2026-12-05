# PWA Architecture — Gradex (Phase 1, Planned)

> Documentation only. No service worker, IndexedDB, manifest, or PWA code is implemented in Phase 1.

## Goals
- Installable PWA on Android and desktop.
- One shared React+TypeScript+Vite codebase.
- Local-only academic data (no mandatory account, no cloud DB).
- Works offline after initial load/cache.
- Safe updates without losing local data.

## Proposed stack
- **App:** React + TypeScript + Vite.
- **Routing:** client-side router (React Router) with URL-addressable routes.
- **Storage:** IndexedDB (via a small wrapper like Dexie or idb) for subjects/settings/templates.
- **PWA:** Web App Manifest + service worker (Workbox/Vite PWA plugin) for app-shell caching.
- **Deployment:** static hosting (later phase, user-approved).

## Data model (local)
Stored in IndexedDB:
- `subjects` (id, name, units, excludeFromGWA, components[])
- `components` embedded or normalized (id, name, weight, dropLowest, scores[])
- `scores` embedded (id, label, score|null, maxScore, date?)
- `settings` (gradingScale, passingMark, targetGrade)
- `templates` (id, name, components[])
- `meta` (schemaVersion, appVersion)

No PII beyond academic records entered by user. No network sync.

## Offline behavior
- **Works offline after first successful load/install:** viewing subjects, calculating grades, adding/editing/deleting local data, viewing progress, exporting backup (file save/share depends on platform capability).
- **Requires internet:** first load (before cached), app updates download, external font/CDN assets if any (prefer local/self-hosted fonts), deployment.
- **No required network for core features.**

## Service worker / caching strategy (planned)
- Precache app shell (HTML, JS, CSS, icons, fonts).
- Runtime cache: stale-while-revalidate for static assets; network-first or cache-first as appropriate for versioned assets.
- Do **not** cache user data in service worker; data lives in IndexedDB.
- Versioned builds; clear old caches on activate.

## Update flow (planned)
- New deployment produces new service worker/assets.
- Installed PWA detects update (SW waiting / update prompt).
- User sees "Update available" prompt with action to refresh/apply.
- On update: app shell updates; **IndexedDB data persists** (separate from cache storage).
- Avoid breaking schema changes; use schemaVersion migrations.

## Data preservation
- IndexedDB persists across normal app updates and browser restarts.
- Service worker/cache updates must not delete IndexedDB.
- Provide backup export/import as user-controlled safety net.
- Migration strategy: versioned schema migrations run on app start; validate before write.

## Security/privacy notes
- All data local by default.
- No analytics/trackers required.
- Backups are user-managed files; warn they contain academic data.

## PWA manifest (planned)
- `name`: "Gradex"
- `short_name`: "Gradex"
- `description`: "A modern academic grade tracker that helps students organize subjects, monitor grades, and understand academic progress."
- `theme_color` / `background_color`: aligned with Gradex dark theme.
- Icons: generated in Phase 2/3 (Gradex-branded, not TagnaGrado).

## Testing checklist (future)
- Install on Android Chrome.
- Install on desktop Chrome/Edge.
- Offline launch after install.
- Add/edit data offline.
- Update app with existing data; confirm data intact.
- Backup/restore round trip.