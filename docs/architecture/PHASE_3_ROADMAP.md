# Phase 3 Roadmap — Gradex (Phase 3A Proposal)

> Phase 3A planning complete. Stages 1-7 implemented with explicit user authorization. Stage 8A (settings persistence & v1 stabilization) implemented with explicit user authorization.

## Status (factual)
- Stage 1 — Data architecture and IndexedDB foundation: **COMPLETE**
- Stage 2A — Grading rule confirmation: **COMPLETE** (decisions confirmed)
- Stage 2B — Grading engine and automated tests: **COMPLETE**
- Stage 3 — Connect subject/score management UI: **COMPLETE** (Subjects + Subject Details only)
- Stage 4 — Progress/analytics/What-If Simulator: **COMPLETE** (Home/Progress/Simulator integrated with real IndexedDB data + grading engine; no templates/backup/PWA)
- Stage 5 — Templates: **COMPLETE** (Templates CRUD + local persistence + apply template in new-subject flow; existing-subject apply deferred for safety)
- Stage 6 — Backup and restore: **COMPLETE** (local JSON export/import, validation/preview/confirm, atomic full replacement with rollback test)
- Stage 7 — PWA and offline behavior: **COMPLETE** (manifest/icons, custom SW app-shell caching + navigation fallback, user-controlled update flow, install/connectivity status, no DB/cache-data coupling)
- Stage 8A - Settings persistence & v1 stabilization: **COMPLETE** (Profile settings persisted to IndexedDB, simulator default target loaded from saved settings, stale layout copy removed, no schema/grading/backup-format changes)
- Stage 8D - Accessibility audit and evidence-backed fixes: **COMPLETE (code audit + targeted fixes; manual AT/device QA pending)**
- Stage 8B/8E+ - Remaining release QA/stabilization: **NOT STARTED** (real-device PWA QA still required before v1)

## Recommended sequence
Order adjusted slightly to de-risk calculations before UI wiring.

### Stage 1 — Data architecture and IndexedDB foundation
- **Objective:** local persistence layer + domain types/validation.
- **Scope:** extend types, add db schema/migrations, repos for subjects/templates/settings/meta, app bootstrap load.
- **Files:** `src/types/*`, `src/domain/*`, `src/db/*`, `src/repositories/*`, `src/hooks/*` (new), small wiring in `main/App`.
- **Depends on:** Phase 2 approval.
- **Acceptance:** DB initializes, defaults seeded, CRUD works in dev, no UI redesign.
- **Tests:** repo + migration unit tests.
- **Risks:** migration mistakes, browser storage limits.
- **Excludes:** grading engine wiring, backup UI, SW.

### Stage 2 — Grading engine and automated tests
- **Objective:** pure calculation/validation engine.
- **Scope:** component/subject/GWA/needed-score functions; validation.
- **Files:** `src/engine/*`, `src/domain/*`, tests.
- **Depends on:** Stage 1 types.
- **Acceptance:** all specified test cases pass; null-vs-zero preserved.
- **Tests:** Vitest unit suite.
- **Risks:** ambiguous rules; handled by documented assumptions.
- **Excludes:** UI connection.

### Stage 3 — Connect subject/score management UI
- **Objective:** real CRUD in existing Subjects/Subject Details screens.
- **Scope:** hook up forms/dialogs, replace sample-data state with persisted data, show engine-derived values.
- **Files:** `src/pages/Subjects.tsx`, `SubjectDetails.tsx`, hooks/services.
- **Depends on:** Stages 1-2.
- **Acceptance:** create/edit/delete subject/component/score persists; refresh keeps data.
- **Tests:** integration tests + manual UI smoke.
- **Excludes:** analytics/simulator/templates/backup.

### Stage 4 — Progress, analytics, and What-If Simulator
- **Objective:** real derived analytics and simulator planning.
- **Scope:** Progress page uses engine; simulator uses in-memory hypothetical scenarios (no writes to real records).
- **Files:** `src/pages/Progress.tsx`, `Simulator.tsx`, `Home.tsx` summaries.
- **Depends on:** Stages 2-3.
- **Acceptance:** analytics match engine; simulator resets and never mutates stored data.
- **Tests:** engine + UI integration.
- **Excludes:** templates/backup/PWA.

### Stage 5 — Templates
- **Objective:** template CRUD and apply-to-subject flow.
- **Scope:** template repo wiring, apply template (confirm before overwrite).
- **Files:** `src/pages/Templates.tsx`, `Subjects.tsx`/subject form, repos.
- **Depends on:** Stage 1 (and 3 for apply flow).
- **Acceptance:** templates persist; apply creates components safely.
- **Tests:** repo/integration.

### Stage 6 — Backup and restore
- **Objective:** safe local export/import.
- **Scope:** export JSON, import validate+preview+confirm+replace transaction.
- **Files:** `src/services/backup.ts`, `Profile.tsx`, repos.
- **Depends on:** Stages 1,5.
- **Acceptance:** round-trip restore preserves data; invalid backup rejected.
- **Tests:** backup validation + restore transaction tests.

### Stage 7 — PWA and offline behavior
- **Objective:** installable/offline app shell.
- **Scope:** manifest, icons, service worker, update prompt.
- **Depends on:** stable app/data.
- **Acceptance:** install/offline/update checks pass.
- **Tests:** Playwright/manual PWA checks.

### Stage 8 — Final integration and QA
- **Objective:** hardening and release readiness.
- **Scope:** bug fixes, accessibility/contrast pass, migration checks, docs.
- **Depends on:** all prior stages.