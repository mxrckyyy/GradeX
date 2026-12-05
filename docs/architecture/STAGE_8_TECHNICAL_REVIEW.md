# Stage 8 Technical Review — Gradex

## 1. Executive summary
Gradex is functionally implemented through the approved v1 scope (Stages 1-7) with a passing automated baseline (9 files / 116 tests, typecheck pass, production build pass) and Stage 7B/7B-1 browser QA evidence for core CRUD, backup/restore, templates, null-vs-zero persistence, offline shell/subject-detail loading, and SW update lifecycle. The codebase is small and generally well-separated (DB/repositories/services/hooks/pages), with the grading engine as a pure tested module.

The main remaining work is not a redesign. It is **v1 stabilization and integration**: Profile settings are still sample-state (not persisted/wired), a few UI labels still reflect Phase 2 sample-data wording, PWA/device verification remains incomplete on real devices, and there are maintainability/reliability gaps (manual state refresh patterns, limited runtime error recovery, no lint/CI guardrails). No confirmed P0/P1 data-loss defects were found in reviewed code/reports; remaining items are mostly P2/P3.

## 2. Workspace and Git state (actual)
- Workspace: `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`
- Branch/remote: `main` tracking `origin/main` (`https://github.com/mxrckyyy/GradeX.git`)
- Latest commit: `e50c204 GradeX`
- `git status --short` (at review time):
  - ` M node_modules/.vite/vitest/da39a3ee5e6b4b0d3255bfef95601890afd80709/results.json` (generated Vitest artifact under `node_modules/.vite`; should not be committed)
  - `?? docs/qa/` (untracked QA evidence from Stage 7A/7B/7B-1; preserve)

No destructive Git commands run. No source files modified during this planning review.

## 3. Existing product scope (approved)
Approved v1 scope (Phase 1/3 docs): local-only offline-first PWA; IndexedDB persistence (`gradex-db` v1); Home/Subjects/Subject Details/Progress/What-If Simulator/Templates/Profile; grading engine (current/pessimistic/realistic/optimistic, required score, GWA, drop-lowest, `excludeFromGWA`); templates CRUD + apply on new subject; JSON backup export/preview/confirm/atomic full restore; installable PWA with app-shell caching and user-confirmed update activation.

Explicit decisions preserved:
- Philippine grading scale store-only in v1 (no transmutation).
- What-If Simulator included; hypothetical values must not mutate saved records.
- Templates included (new-subject apply; no existing-subject apply).
- Profile is 4th primary nav destination.
- Mobile floating bottom nav; desktop sidebar.
- No auth/cloud/backend. IndexedDB local persistence.

## 4. Actual architecture assessment

### Structure (observed)
- UI/pages: `src/pages/*`, `src/components/*`
- Domain/services: `src/lib/grading/*`, `src/lib/subjects/*`, `src/lib/templates/*`, `src/lib/backup/*`, `src/lib/subjects/subjectMetrics.ts`
- Persistence: `src/db/client.ts`, `src/db/schema.ts`, `src/repositories/*`
- Hooks: `src/hooks/useSubjects.ts`, `useSubject.ts`, `useTemplates.ts`
- PWA: `public/sw.js`, `public/manifest.webmanifest`, `src/pwa/registerSW.ts`, `src/pwa/usePwaStatus.ts`, `src/components/PwaStatus.tsx`
- Types: `src/types/index.ts`

### Strengths
- Grading engine is pure and unit-tested (`src/lib/grading/*`), reused by services/UI.
- Repositories isolate IndexedDB access; backup/restore reuses repo/store transaction helpers.
- Backup validation reuses subject/template validation (`validatePersistedSubject/Template`).
- SW does not touch IndexedDB and caches app shell only.

### Findings
- **P2 — Settings integration incomplete.** `settingsRepo` exists and backup stores settings, but `src/pages/Profile.tsx` uses `sampleSettings` local state and `save()` only sets sample-state notice ("No real persistence in this screen yet"). No hook/service wires settings into app behavior. Simulator target defaults to local `'90'` (`src/pages/Simulator.tsx`), not saved settings.
- **P2 — Stale Phase 2 UI copy.** `src/components/Layout.tsx` footer still shows "Local-only v1 UI" / "Sample data for review" even though app uses real IndexedDB data.
- **P3 — State refresh is manual/local.** Hooks load on mount and keep local React state; cross-page freshness relies on remount/navigation or full reload after restore (`Profile.tsx` uses `window.location.reload()`). No shared store/subscription; acceptable for v1 but a maintenance risk as features grow.
- **P3 — Duplicated form parsing logic.** Component form parsing/weight-total calculation appears in Subjects/SubjectDetails/Templates pages with similar patterns; services already contain validation logic but UI has local parsing helpers.
- **P3 — TypeScript strictness/guardrails.** No ESLint script; tsconfig not inspected for strict flags in this review, but code uses some `(record as any)?.id` fallback paths and ad-hoc validation in UI.

## 5. Data integrity assessment
- **Good:** DB schema/version centralized (`db/schema.ts`, `gradex-db` v1). `openDatabase()` creates stores/indexes and seeds defaults/meta.
- **Good:** Backup export reads subjects/templates/settings in one readonly transaction (`buildBackupPayload`). Restore validates fully before write and performs clear+put across `subjects/templates/settings/meta` in one readwrite transaction (`restoreBackupPayload`).
- **Good:** Validation rejects malformed/invalid/unsupported backup; null-vs-zero preserved by data model and tests.
- **Risk P2 — Restore is destructive by design but only protected by UI confirm.** This is intended (full replacement) and documented; browser-level rollback failure injection was not verified (automated rollback test passed).
- **Risk P3 — No explicit DB-unavailable recovery UX beyond hook/page errors.** `openDatabase()` throws `DbError`; hooks/pages catch and show errors, but there is no global recovery path/export guidance when IndexedDB is unavailable/quota-blocked.
- **Risk P3 — `updatedAt` ownership is mixed.** Some updates set timestamps in services/repos (`settingsRepo.put` defaults `updatedAt`); backup preserves settings `updatedAt` optionally. Not a corruption risk, but inconsistent.

## 6. Grading-engine assessment
- **Good:** Pure functions in `src/lib/grading/gradingEngine.ts` with tests (`gradingEngine.test.ts`). Handles null-vs-zero, drop-lowest (ratio, stable original-index tie-break), weight validation (0.01 tolerance), remaining weight/required score states, GWA map/eligibility.
- **Good:** Services/UI reuse engine (`subjectService`, `templateService`, `subjectMetrics`, pages). Backup validation reuses service validators.
- **Observation P3 — Target/passing settings not connected.** Engine supports required score/targets; Simulator has local target only. Profile has target/passing mark but not persisted/used. This is an integration gap, not formula error.
- **Observation P3 — Rounding/formatting responsibility is split but acceptable.** Engine exposes `roundForDisplay`/format helpers; UI sometimes formats directly. No confirmed calculation mismatch.

## 7. PWA assessment
- **Good:** Manifest/icons present (`public/manifest.webmanifest`, icons). SW is explicit, versioned (`gradex-shell-v1`), app-shell precache + runtime cache, navigation network-first with offline fallback, no IndexedDB access.
- **Good:** Update flow is user-controlled (`registerSW.ts` waits for `SKIP_WAITING` message; `usePwaStatus`/`PwaStatus` banner). Browser QA confirmed waiting/no-auto-activate/banner/user-accepted activation.
- **Limitation P2 — Real-device install/offline verification not done.** QA 7A/7B/7B-1 were headless/desktop browser-context checks.
- **Limitation P3 — SW update content-marker inconclusive.** Lifecycle passed; post-update content marker check inconclusive in controlled test.
- **Risk P3 — External font dependency.** `index.html` loads Google Fonts; SW ignores cross-origin. Offline falls back to system fonts (acceptable) but should be documented as limitation.
- **Risk P3 — Manual SW version bump.** `public/sw.js` version constant is manual; acceptable with documented release checklist.

## 8. UI/UX assessment (no redesign)
- **Good:** Route structure matches approved IA. Responsive nav (desktop sidebar/mobile floating bottom) implemented. Empty/loading/error states exist in key pages. Modals use shared component.
- **P2 — Stale/misleading copy:** Layout footer "Sample data for review" is inaccurate post-Stage 3+. Profile says "Preferences saved (sample UI state only)" which is accurate but indicates unfinished integration.
- **P3 — Accessibility verification depth limited.** Basic labels/live regions/skip link present in code paths, but no full screen-reader audit and limited keyboard automation.
- **P3 — Profile includes PWA-related info but install/update UX is global banner only.** Acceptable; no redesign needed.

## 9. Test coverage assessment
- **Present:** 9 Vitest files / 116 tests covering grading engine, DB client, subject/template services, subject metrics, backup service, PWA manifest/SW source/registration.
- **Gaps P2:**
  - No browser E2E in CI (Playwright used ad hoc; scripts stored in docs/qa).
  - No automated UI tests for Profile settings persistence once implemented.
  - No restore-failure browser-level test (unsafe by design; keep automated rollback test).
- **Gaps P3:**
  - No accessibility automation (axe) or screen-reader checklist artifact.
  - No real-device PWA install checklist results.
  - No lint/format command in package scripts.

## 10. Completed and incomplete features

| Area | Status | Evidence / notes |
|---|---|---|
| IndexedDB foundation/repos | Complete and verified | Stage 1 report; db/repo tests pass. |
| Grading engine | Complete and verified | Stage 2B report; grading tests pass. |
| Subjects/components/scores CRUD | Complete and verified (browser + automated) | Stage 3 + 7B/7B-1 evidence. |
| Null vs zero persistence | Complete and verified | 7B-1 browser + backup JSON evidence. |
| Home/Progress analytics from real data | Complete and verified (smoke/browser) | Stage 4; 7A/7B screenshots. |
| What-If Simulator (non-mutating) | Complete and verified (code + smoke) | Stage 4; simulator uses local state. |
| Templates CRUD + apply on new subject | Complete and verified | Stage 5; 7B-1 browser evidence. |
| Backup export/restore | Complete and verified | Stage 6; 7B/7B-1 browser evidence. |
| PWA manifest/SW/offline/update lifecycle | Implemented and partially verified | Lifecycle/browser smoke pass; real-device install not verified; content-marker inconclusive. |
| Profile grading preferences persistence/integration | Partially implemented | UI exists but save is sample-state only; settingsRepo/backup support exists. |
| Layout stale "sample data" footer | Implemented but inaccurate | `Layout.tsx` footer copy stale. |
| Real-device PWA/mobile/accessibility audit | Not implemented / incomplete | QA limitation. |

## 11. Technical debt register

| ID | Finding | Category | Priority | Evidence | Recommendation |
|---|---|---|---|---|---|
| TD-01 | Profile grading preferences not persisted or integrated | Product integration | P2 | `src/pages/Profile.tsx` uses `sampleSettings`, save shows sample-state notice; `src/repositories/settingsRepo.ts` unused by UI; simulator uses local target | Implement settings service/hook and wire Profile + relevant consumers with explicit scope. |
| TD-02 | Layout footer claims "Sample data for review" | UX accuracy | P2 | `src/components/Layout.tsx` footer text | Replace with accurate local/offline status copy; no redesign. |
| TD-03 | No real-device PWA install/offline verification | PWA QA | P2 | Stage 7A/7B/7B-1 reports: headless only | Run manual device checklist (Android/desktop) and record evidence. |
| TD-04 | Manual cross-page refresh patterns | Architecture | P3 | Hooks load on mount; restore forces `window.location.reload()` | Keep for now; consider lightweight refresh event/store only if needed by settings integration. |
| TD-05 | DB unavailable/quota recovery UX limited | Reliability | P3 | `db/client.ts` throws DbError; pages show generic errors | Add actionable error copy and backup/export guidance where safe. |
| TD-06 | SW update content marker inconclusive | PWA QA | P3 | 7B/7B-1 SW update results | Optional controlled recheck; lifecycle already passed. |
| TD-07 | No lint/format/CI guardrail scripts | Tooling | P3 | `package.json` scripts only dev/build/lint(typecheck)/preview/test/typecheck | Add lint/format or CI workflow in a scoped tooling stage. |
| TD-08 | Missing README/project runbook | Docs | P3 | No `README.md` at repo root | Add concise README after stabilization decisions. |

## 12. Risks and recommendations
- **Primary product risk:** users can change settings in Profile but they are not actually saved (except backup stores DB settings record default) — this is confusing and should be fixed before calling v1 fully stabilized.
- **Primary release risk:** PWA works in automated/browser smoke but not verified on real install targets.
- **Data safety:** no confirmed corruption/loss issue; keep backup/restore atomicity and validation unchanged.

Recommendation: make the next stage a **small v1 stabilization/integration stage** focused on settings persistence + stale copy cleanup + targeted tests/docs, then a separate device/PWA QA pass if needed. Avoid bundling major redesign/refactor.