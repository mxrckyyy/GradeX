# Phase 3 Approval Record — Gradex

## Status
- **Phase 3A (Functional Architecture & Implementation Planning):** COMPLETE (documentation prepared).
- **Stage 1 implementation authorization:** EXPLICITLY GRANTED by user (chat request: "Phase 3, Stage 1... The user has explicitly approved Stage 1").
- **Stage 1 (Data architecture and IndexedDB foundation):** IMPLEMENTED (foundation only). See `docs/architecture/STAGE_1_IMPLEMENTATION_REPORT.md`.
- **Stage 2+ implementation authorization:** NOT GRANTED. Do not begin Stage 2 automatically.

## Proposed Stage 1 for approval
**Stage 1 — Data architecture and IndexedDB foundation**
- Add domain types/validation, IndexedDB schema/migrations, repositories, and app data bootstrap.
- No grading engine wiring to UI yet (beyond types), no backup import/export processing, no service worker.
- Requires explicit user approval before starting.

## Confirmed constraints (must remain true)
- Gradex local-only/offline-first, no auth/cloud/backend.
- Philippine grading scale store-only in v1.
- What-If Simulator included; hypothetical values must not mutate real records.
- Templates included.
- Nav: Home/Subjects/Progress/Profile (mobile floating bottom, desktop side nav).
- Preserve approved UI.

## Open decisions / assumptions to confirm
1. Weight totals must equal 100% before save (recommended: block save; allow UI warning while editing).
2. Drop-lowest tie-breaking: deterministic (ratio then original order).
3. Restore strategy v1: full replace after preview+confirm (no merge).
4. No academic term/period entity in v1 (not in approved UI).
5. Dependency approvals needed later for `idb` (optional), `vitest`/testing libs, and PWA plugin.

## Approval gate
User must explicitly approve Stage 1 (and any dependency additions when proposed) before implementation begins.