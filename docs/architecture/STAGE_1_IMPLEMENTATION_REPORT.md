# Stage 1 Implementation Report — Data Architecture & IndexedDB Foundation

## Status
- **Stage:** 1 (Data architecture and IndexedDB foundation)
- **Implementation:** COMPLETE (foundation only)
- **UI connected to DB:** NO
- **Grading engine / backup / PWA / What-If logic:** NOT IMPLEMENTED (excluded)

## Workspace verification
- Working directory: `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`
- Git: no repository (`NO_GIT_REPO`)
- Existing Gradex Phase 2 UI preserved; no workspace switch; TagnaGrado not modified.

## Initial / final state (relevant)
- Initial: Phase 2 UI + Phase 3A planning docs present; no `src/db`/`src/repositories`; no test runner.
- Final: added DB foundation (`src/db/*`), repositories (`src/repositories/*`), domain/repo tests (`src/db/db.test.ts`), Stage 1 report. UI pages/components unchanged.

## Database schema (implemented)
- **DB name:** `gradex-db` (`src/db/schema.ts`)
- **Version:** `1`
- **Library:** native IndexedDB API (no `idb` runtime dependency)

### Object stores / indexes
| Store | Key path | Indexes | Purpose |
|---|---|---|---|
| `subjects` | `id` | `by_name` (`name`), `by_updatedAt` (`updatedAt`) | Subject records (nested components/scores) |
| `templates` | `id` | `by_name` (`name`) | Template records |
| `settings` | `key` | none | Singleton app settings (`key: "app"`) |
| `meta` | `key` | none | Schema/app metadata (`schemaVersion`, `app`) |

## Domain types (implemented)
Updated `src/types/index.ts` (additive, UI-compatible):
- `Subject`, `GradeComponent`, `Score` preserved; added optional `createdAt/updatedAt` on Subject.
- `Template` preserved; added optional `createdAt/updatedAt`.
- `Settings` preserved; added optional `updatedAt`.
- Added `SettingsRecord` (`key: 'app'` + settings), `MetaRecord`, `BackupMetadata`.
- Added `DEFAULT_SETTINGS` (`percentage`, passingMark 75, targetGrade 85).

**Null-vs-zero preserved:** `Score.score` remains `number | null`; `null` = not recorded, `0` = recorded zero. No conversion performed.

## Repository structure
- `src/repositories/subjectsRepo.ts`: `list/get/put/delete/bulkPut/clear/replaceAll`
- `src/repositories/templatesRepo.ts`: `list/get/put/delete/bulkPut/clear/replaceAll`
- `src/repositories/settingsRepo.ts`: `get/put` (singleton key `app`; defaults merged)
- `src/repositories/metaRepo.ts`: `get/put`

Repos use typed models and do not contain UI or grading logic.

## Initialization / migration / transaction behavior
- `openDatabase()` opens `gradex-db` v1; caches DB promise; resets on close/versionchange/failure.
- `onupgradeneeded` uses `event.oldVersion` (correct upgrade event source) and runs `migrate()`.
- v1 migration creates stores/indexes and seeds defaults in the same upgrade transaction:
  - settings: `{ key:"app", gradingScale:"percentage", passingMark:75, targetGrade:85, updatedAt }`
  - meta: `schemaVersion=1`, `app="Gradex"`
- Future migrations: guarded by `if (oldVersion < n)` blocks (foundation only; no invented future schema).
- `withStore`/`withStores` create explicit transactions, await request results, await `tx.oncomplete`, abort on error, and throw typed `DbError` (no fake success).
- `replaceAll` clears+writes within one transaction for the target store.

## Error handling
- `DbError` with codes: `UNAVAILABLE`, `OPEN_FAILED`, `UPGRADE_FAILED`, `TRANSACTION_FAILED`, `REQUEST_FAILED`, `NOT_FOUND`, `VALIDATION_FAILED`.
- IndexedDB unavailable/missing stores/request failures surface as errors; repos do not swallow failures.
- No silent data loss; no destructive clear of existing data outside explicit repo methods.

## Dependencies added
- `vitest@^4.1.4` (dev) — automated tests per testing strategy.
- `fake-indexeddb@^6.2.5` (dev) — isolated IndexedDB test environment; no real browser data access.
No runtime dependencies added. No PWA/grading-engine deps added.

## Tests implemented
`src/db/db.test.ts` (Vitest + fake-indexeddb, isolated DB per test):
- DB initialization: creates v1 stores/indexes; seeds defaults/meta; reopens existing DB without data loss; unavailable IndexedDB error.
- Subjects repo CRUD/list/missing-record; preserves `null` vs `0` scores and nested relationships; bulkPut/clear.
- Templates repo CRUD.
- Settings repo persistence/update.
- Meta repo persistence.
- Transaction failure: missing store/request path rejects (no fake success).

## Verification results
- `npm test` (`vitest run`): **PASS** — 1 file, 12 tests passed.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS** (UI build unchanged).

## UI preservation verification
- No page/component/layout/route/sample-data UI wiring changed for Stage 1.
- Existing Phase 2 screens remain source-based sample-data UI.
- Build succeeds with unchanged UI entry points.

## Known limitations / follow-ups (next stages, not implemented)
- No UI-to-IndexedDB integration/bootstrap wiring in pages.
- No runtime domain validation layer beyond TypeScript types and DB error handling (Stage 2+ can add runtime validation).
- No grading engine/calculation logic.
- No What-If calculation or persistence logic (and none added).
- No backup export/restore, no service worker/offline caching, no auth/cloud/backend.
- `replaceAll` is per-store; cross-store restore transaction helper exists (`withStores`) for future backup stage.

## Explicit exclusions confirmation
Did NOT implement: grade calculations, drop-lowest, prediction/required-score/GWA, What-If calculation logic, UI-to-database integration, real template application workflow, backup export/restore, service worker/offline caching, auth/cloud/backend.
