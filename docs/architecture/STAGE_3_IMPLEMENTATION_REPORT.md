# Stage 3 Implementation Report — Subjects and Scores UI Integration

## Status
- **Stage:** 3 (Subjects and Scores UI-to-DB/Grading Engine Integration)
- **Implementation:** COMPLETE for approved Stage 3 scope.
- **Deferred (not implemented):** Progress dashboard integration, Analytics, What-If Simulator UI, Templates UI integration, Backup/Restore, PWA/service worker/offline, auth/cloud/backend, Philippine transmutation.

## 1) Workspace verification
- Working directory: `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`
- Git: `NO_GIT_REPO` (no git actions).
- Read before changes: `AGENTS.md`, Phase 1/2 records, Phase 3 architecture docs, `STAGE_1_IMPLEMENTATION_REPORT.md`, `STAGE_2A_GRADING_DECISIONS.md`, `STAGE_2B_GRADING_ENGINE_REPORT.md`, `src/db/*`, `src/repositories/*`, `src/lib/grading/*`, `src/types/index.ts`, sample data, Subjects/SubjectDetails pages, shared components/routing/styles, package scripts/deps/tests.
- No workspace switch. TagnaGrado not modified.

## 2) Initial / final state
- **Initial:** Stage 1 DB/repos + Stage 2B grading engine implemented; Subjects/SubjectDetails still used sample/local state only.
- **Final:** Subjects and Subject Details connected to IndexedDB (`subjectsRepo`) and grading engine (`src/lib/grading`); persistent CRUD + calculated grades; tests/typecheck/build passing.
- **Files created:** `src/lib/subjects/subjectService.ts`, `src/hooks/useSubjects.ts`, `src/hooks/useSubject.ts`, `src/lib/subjects/subjectService.test.ts`, `docs/architecture/STAGE_3_IMPLEMENTATION_REPORT.md`.
- **Files modified:** `src/pages/Subjects.tsx`, `src/pages/SubjectDetails.tsx`, `docs/architecture/PHASE_3_ROADMAP.md` (status note only).

## 3) Integration architecture
- **Persistence source of truth:** IndexedDB via existing `subjectsRepo` (`gradex-db`).
- **Calculation source of truth:** existing Stage 2B grading engine (`calculateSubjectPrediction`, `calculateComponentPercent`, `applyDropLowest`, validation/format helpers). No grading formulas duplicated in React.
- **UI state:** React local/hook state for loaded records, form drafts, loading/error/saving notices.
- **Service layer:** `src/lib/subjects/subjectService.ts` handles ID/timestamp creation, normalization, runtime validation, weight-rule enforcement, and repo save/delete orchestration.
- **Hooks:** `useSubjects` (list/load/create/update/delete) and `useSubject` (route-based load/update/save score/delete score).

## 4) Subject loading/persistence
- On load, hooks call `openDatabase()` then `subjectsRepo.list()/get()`.
- No sample-data seeding. No DB clear/recreate. Empty DB shows existing empty state.
- Loading and error states shown on Subjects and Subject Details.
- Refresh/direct URL: Subject Details loads by route ID from repo.

## 5) Subject create/edit/delete
- Create: validates name/units/components/weights, generates stable ID (`crypto.randomUUID()` fallback), sets `createdAt`/`updatedAt`, saves via repo, updates UI after success.
- Edit: preserves existing subject ID/createdAt and existing component/score IDs/scores where kept; updates `updatedAt`; saves via repo.
- Delete: explicit confirmation modal; deletes via repo; UI updates only after success; failure shows message.
- Duplicate submission prevention: `saving` guards disable actions while async save/delete in flight.

## 6) Component management & weight validation workflow
- Add/edit/remove component in in-memory draft modal (Subjects page and Subject Details edit modal).
- Component fields: name, weight, drop-lowest count.
- Weight validation uses engine `validateWeightTotal` (no duplicated formula).
- **Rule enforced (Decision 1):** save blocked unless total == 100% within 0.01 percentage-point tolerance. No auto-normalization.
- UI shows current total, valid/invalid state, missing or excessive amount.
- Zero-weight component allowed when total remains valid.
- Invalid drop-lowest (negative/non-integer) blocked before save.
- Draft can be edited freely; only valid final config is persisted.

## 7) Score management
- Add/edit/delete score in Subject Details modal.
- Supports recorded numeric score, recorded zero, and explicit missing (`Not recorded` checkbox => `score: null`).
- Clearing a score back to null: edit score and mark “Not recorded”.
- Validation uses engine `validateScoreEntry`; rejects negative, > maxScore, non-finite, invalid maxScore, missing label.
- Persistence via repo-backed subject update; unrelated components/scores preserved.
- Recalculation updates immediately from loaded updated subject state.

## 8) Null-vs-zero handling
- `null` = not recorded/missing; `0` = recorded zero.
- UI labels show “(missing)” and “(zero)”; “Not recorded” toggle; score value input disabled when not recorded.
- No truthiness checks used for score values in new logic; explicit `=== null` / numeric checks.

## 9) Grading engine integration
- Used: `calculateSubjectPrediction`, `calculateComponentPercent`, `applyDropLowest`, `validateWeightTotal`, `validateScoreEntry`, `formatGrade`, `formatPercentWhole`.
- Displayed: current grade, completion/progress, remaining weight, per-component grade, recorded count, dropped-from-calculation count, dropped/missing badges.
- Dropped scores remain visible (marked “Dropped”); calculations exclude them per engine.
- Unavailable/invalid grading setup shows “—”/messages; never shows `0.00` as fake missing grade.

## 10) Runtime validation of persisted data
- `validatePersistedSubject` checks shape/required fields and runs grading-engine component/score validation before use.
- Invalid stored records are not deleted or overwritten; they are surfaced as an invalid-data warning/state and left in DB for recovery.

## 11) Loading / error states
- Subjects: loading card, load error alert with retry, invalid-record warning, empty state.
- Subject Details: loading, DB error + retry, invalid stored-record state, not-found state, save/delete failure notices.
- Save/delete buttons disabled during async operations.

## 12) Automated tests and results
- Added `src/lib/subjects/subjectService.test.ts` (11 tests) covering: subject CRUD persistence, reopen persistence, empty DB, invalid total weight below/above 100, zero-weight valid config, score create zero/null/positive, edit/clear score, preserve unrelated IDs/scores, reject invalid scores, no false save for invalid, grading recalculation/drop-lowest integration, invalid persisted record preserved.
- Full suite: `npm test` — **PASS** (4 files, 89 tests).
- Existing Stage 1 DB and Stage 2B grading tests remain passing.

## 13) TypeScript/build results
- `npm run typecheck` — **PASS**.
- `npm run build` — **PASS**.

## 14) Responsive verification
- Code-level responsive safeguards preserved (existing layout/components, `minWidth:0`, wrap/flex, modal max-height/overflow, no fixed-width form controls added).
- **Browser/viewport screenshot automation not executed in this environment** (no Playwright/browser capture run). Visual verification at 375x812, 390x844, 430x932, 1366x768, 1440x900 was **not physically screenshot-verified** in this run; limitation stated honestly.

## 15) Data preservation checks
- No DB clear/recreate on startup.
- No sample-data seeding into IndexedDB.
- Invalid persisted records preserved (test confirms).
- Failed saves do not persist invalid score records (test confirms).
- UI does not delete on failed delete.

## 16) Known limitations
- Home/Progress/Simulator/Templates/Profile still use sample data (deferred by scope).
- No browser screenshot evidence captured in this run.
- Subject Details edit modal duplicates component-form logic (small, contained; could be refactored later).
- No backup/import/export, no PWA/offline, no sync/auth.
- Route-based subject load depends on local DB contents (expected for local-first app).

## 17) Explicitly deferred functionality
- Progress dashboard integration, analytics integration, What-If Simulator UI/persistence, Templates UI integration, backup export/restore, service worker/offline caching/install prompt, cloud sync/auth/backend APIs, Philippine grade transmutation, new grading formulas outside approved engine.
