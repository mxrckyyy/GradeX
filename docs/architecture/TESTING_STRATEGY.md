# Testing Strategy — Gradex (Phase 3A Proposal)

> Planning only. No test deps installed now.

## Recommended tools (when approved)
- **Vitest** — unit/integration for pure TS/domain/engine.
- **@testing-library/react + jsdom** — UI integration.
- **Playwright** — E2E/browser smoke (already available ad hoc).
- **fake-indexeddb** (or equivalent) — IndexedDB repo tests in Node/Vitest.

## Test layers

### 1. Unit (grading engine)
- component percent (normal, null scores, zeros, invalid maxScore)
- dropLowest (0, >count, ties, keeps one)
- subject prediction (current/pessimistic/realistic/optimistic/progress/remaining)
- scoreNeeded (secured/impossible/boundary/no remaining)
- GWA (excludeFromGWA, ungraded, invalid units, empty)
- validation helpers (weights total 100, bounds)

### 2. Repository tests (IndexedDB)
- CRUD subjects/templates/settings
- initialization defaults
- migration v1->v2 (future) preserves data
- restore transaction all-or-nothing on failure
- invalid backup rejected

### 3. UI integration
- add/edit/delete subject updates list
- add/edit/delete score updates details
- null vs zero rendered distinctly
- simulator does not mutate stored subject
- template apply flow confirms before overwrite
- backup preview/confirm flow (mocked service)

### 4. E2E/smoke
- route navigation
- responsive nav behavior
- offline launch (PWA stage)
- update prompt (PWA stage)

## Data integrity cases
- missing score (`null`) excluded from averages
- zero score included
- duplicate IDs rejected
- weight total != 100 blocked with clear message
- restore invalid JSON/file rejected

## CI/local commands (future)
- `npm run typecheck`
- `npm run test`
- `npm run build`
- Playwright smoke on critical routes/viewports.