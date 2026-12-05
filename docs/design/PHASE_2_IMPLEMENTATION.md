# Phase 2 Implementation — Gradex (UI-only)

## Status
- Phase 2 UI implementation completed for review (**Approval 2 pending**).
- Scope: frontend UI only with realistic sample data and temporary local UI state.
- No real calculations, persistence, backend, auth, cloud sync, or PWA runtime features implemented.

## Stack (implemented)
- React 19 + TypeScript + Vite
- Tailwind CSS v4 (`@tailwindcss/vite`) for utility support + project CSS tokens in `src/index.css`
- React Router (client-side routing)
- Lucide React icons

## Font
- **Plus Jakarta Sans** (Google Fonts, SIL Open Font License / OFL). Loaded via Google Fonts in `index.html`.
- Fallbacks: `system-ui, -apple-system, sans-serif`.
- Numeric alignment: `font-variant-numeric: tabular-nums` (`.tnum`).

## Architecture
- `src/main.tsx` — app bootstrap
- `src/App.tsx` — route map
- `src/components/Layout.tsx` — responsive shell/nav (mobile floating bottom nav, desktop side nav)
- `src/components/ui.tsx` — shared UI primitives (Button, Card, Field, Input/Select, ProgressBar, Modal, EmptyState)
- `src/pages/*` — screen pages
- `src/data/sampleData.ts` — typed sample subjects/templates/activities/settings
- `src/types/index.ts` — domain UI types
- `src/lib/utils.ts` — formatting helpers

## Routes / screens implemented
- `/` — Home dashboard
- `/subjects` — Subjects list + add/edit/delete dialogs (sample state)
- `/subjects/:id` — Subject details (components, weights, scores, null-vs-zero, add/edit/delete score dialogs)
- `/subjects/:id/simulator` and `/simulator` — What-If Simulator (dedicated planning screen)
- `/progress` — Progress & analytics (sample charts/stats)
- `/templates` — Templates browsing/management (sample state)
- `/profile` — Profile/preferences/backup entry points/app info

## Component-weight UI status (Add/Edit Subject)
- **Implemented (UI-only, temporary state):** add grading component, edit component name, edit weight, edit drop-lowest (optional), remove component with confirmation, total displayed weight, illustrative validation state when weights do not total 100%.
- **Not implemented:** real weighted-grade calculations, real validation/business rules engine, persistence.

## Responsive navigation
- **Mobile (<1024px):** floating bottom nav (4 items: Home/Subjects/Progress/Profile), safe-area bottom padding, content bottom padding to avoid overlap.
- **Desktop (>=1024px):** clean side nav with same 4 destinations; main content centered (max 1120px).

## Independent reviewer findings (separate pass)
- **Reviewer:** `interface-reviewer` subagent (session `ses_dbbfe0cfdffeUUDECnsjj0qvMq`), using `reviewing-interface-quality` skill and Playwright-rendered DOM probes (1440×900 + 390×844). Reference PNG could not be visually inspected by the model (image-input limitation).
- **Critical (verified by DOM probe):** Modal lacked keyboard trap / Escape close / focus return (`src/components/ui.tsx`). **Fixed:** added focus move on open, Tab trap, Escape close, focus restore, `aria-labelledby`.
- **Critical (verified by contrast math):** Primary button white text on `#8B5CF6` was ~4.23:1. **Fixed:** primary fill darkened to `#7C3AED` (hover `#6D28D9`) to improve contrast while keeping purple identity.
- **Important (fixed):** Placeholder contrast raised (`#7F7A90` -> `#8A859A`). Notices now use `role="status" aria-live="polite"`. Skip link added (`Layout.tsx`, `index.css`) and main content focusable.
- **Minor (fixed):** Progress chart bars given grouped `role="img"` label and decorative bars marked `aria-hidden`.
- **Minor (not changed, low risk):** spacing/radius token drift from inline literals; two nav landmarks exist but non-active one is display:none. Subjective/low-impact.
- **Non-issues confirmed:** no horizontal page overflow at 390px on tested routes; focus ring visible; reduced-motion handled; `lang="en"`; one h1 per page; labeled form fields; missing-vs-zero score distinction clear.

## Reference comparison findings
- **Reference:** `docs/design/references/Gradex UI.png` (PNG 4260×1808, authoritative).
- **Method:** code/token comparison against documented reference rules + Playwright screenshots for manual owner comparison. **Limitation:** model could not visually inspect the PNG (image-input unsupported); no pixel-perfect claim.
- **Aligned by implementation:** dark near-black/purple foundation, violet accent/gradient hero, strong typography hierarchy (Plus Jakarta Sans), compact card surfaces, progress bars, floating mobile bottom nav with 4 items, desktop side nav adaptation, restrained borders/glow.
- **Needs owner visual confirmation:** exact spacing/proportions, gradient stop tuning, icon/detail parity, and overall match to `Gradex UI.png`.

## Responsive viewport verification (actual)
Screenshots captured with Playwright (Chromium) for every implemented screen at required viewports:
- Mobile: **375×812**, **390×844**, **430×932**
- Desktop: **1366×768**, **1440×900**
- Screens per viewport: Home, Subjects, Subject Details, Progress, Simulator, Templates, Profile.
- Evidence files: `docs/design/p2-<screen>-<viewport>.png` (35 files).

## Sample-data / interaction behavior (temporary)
- Local component state only; refresh resets changes.
- Subjects: add/edit/delete via dialogs; component-weight editor (UI-only) with temporary validation state.
- Subject details: add/edit/delete score via dialogs; preserves missing (`null`) vs zero (`0`) display.
- Simulator: scenario/subject/inputs update local UI state; outcomes are illustrative preset labels (no real calculations).
- Templates: add/edit/delete sample state.
- Profile: preferences form local state; backup/restore buttons open preview dialogs (no real file processing).
- No fake persistence, no IndexedDB/localStorage app data, no backend.

## Deferred (not implemented)
- Real grade calculations/prediction/required-score engine
- Drop-lowest calculation logic (UI shows configuration only)
- IndexedDB/localStorage persistence
- Backup export/restore processing
- Service worker/offline caching/PWA install behavior
- Auth/cloud sync/backend APIs

## Verification
- `npm run typecheck` (tsc --noEmit): **PASS** (after fixes)
- `npm run build` (tsc --noEmit + vite build): **PASS** (after fixes)
- Lint script: not configured separately; typecheck used (not claimed as ESLint pass).
- Automated tests: none present.
- Dev server smoke run: Vite served on `127.0.0.1:4173`.

## Remaining limitations
- Pixel-level reference comparison against `Gradex UI.png` requires manual owner review (model image-input limitation).
- Interface-reviewer subagent used DOM/Playwright probes, not human visual perception; owner should review screenshots.
- Charts are simple CSS bars (no chart library).
- Add/Edit Subject is UI-only (temporary state) and does not include full template-apply workflow wiring.
- No ESLint/tests configured.
- No Git repo initialized (workspace has no `.git`).