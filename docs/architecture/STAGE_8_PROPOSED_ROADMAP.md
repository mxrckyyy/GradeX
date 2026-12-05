# Stage 8 Proposed Roadmap — Gradex

## 1. Recommended next stage
**Stage 8A — Settings Persistence & v1 Stabilization (small integration stage)**

**Why this next:** The highest-impact remaining v1 gap is Profile settings: the UI exists but does not persist to IndexedDB and is not wired to app behavior (`Profile.tsx` currently sample-state). This creates a real user-facing correctness/trust issue. It is small, bounded, and builds on existing `settingsRepo`/backup schema. PWA/device QA and larger refactors can follow after settings behavior is explicitly confirmed.

## 2. Scope boundaries

### In scope
- Persist Profile grading preferences to IndexedDB via existing `settingsRepo` (and/or small settings service/hook).
- Load/save real settings in Profile (replace `sampleSettings`/fake-save message).
- Define and implement approved settings behavior (see decisions): grading scale store-only, passing mark/target grade usage.
- Make backup/restore and settings state consistent after restore (already reloads page; verify).
- Fix stale UI copy in `Layout.tsx` ("Sample data for review") to accurate local/offline wording.
- Add/update tests for settings repo/service/hook and Profile integration logic.
- Update docs (Phase 3 roadmap/status note, Stage 8A report when implemented).

### Explicitly out of scope
- No redesign of approved screens.
- No new grading formulas or Philippine transmutation.
- No cloud/auth/sync/backend.
- No IndexedDB schema/version/store changes.
- No SW/PWA architecture changes except maybe text/docs; no cache strategy rewrite.
- No existing-subject template apply.
- No new analytics/history features.
- No destructive git cleanup/commit/push.

## 3. Implementation sequence
1. **Confirm decisions (approval gate):** settings semantics (target/passing/grading scale scope).
2. **Inspect current consumers:** Profile, Simulator, Progress/Home, backup service, settingsRepo.
3. **Add settings domain/service layer:** `src/lib/settings/settingsService.ts` (validation/normalize) + `src/hooks/useSettings.ts` (load/save/error state).
4. **Wire Profile:** load real settings, validate inputs, save to DB, show real success/error states.
5. **Wire approved consumers:** only where approved (e.g., Simulator default target from saved settings) without changing calculations.
6. **Copy cleanup:** update Layout footer stale sample-data text.
7. **Tests:** unit tests for settings validation/service; hook/repo integration with fake-indexeddb; update backup tests only if needed.
8. **Manual verification:** Profile save persists after refresh; backup export/restore preserves settings; no regression in grading/subjects/templates.
9. **Docs/report:** record decisions and results.

## 4. Expected files/modules affected
Likely:
- `src/pages/Profile.tsx`
- `src/components/Layout.tsx`
- `src/repositories/settingsRepo.ts` (only if small fix needed)
- `src/lib/settings/*` (new, if approved)
- `src/hooks/useSettings.ts` (new)
- `src/pages/Simulator.tsx` (only if target default is wired to saved setting)
- `src/lib/backup/backupService.ts` / tests (verification only; no format change)
- `src/types/index.ts` (only if settings type needs clarification; avoid schema change)
- `docs/architecture/PHASE_3_ROADMAP.md`
- `docs/architecture/STAGE_8A_IMPLEMENTATION_REPORT.md` (future implementation stage)

Explicitly not affected:
- `src/lib/grading/*` formulas
- `src/db/schema.ts`, DB version/stores
- `public/sw.js`, manifest/icons
- backup JSON format

## 5. Test strategy
- Automated: existing `npm test`, `npm run typecheck`, `npm run build`.
- Add: settings service validation tests (range/scale/updatedAt handling), repo round-trip test (fake-indexeddb), integration test for Profile save/load logic if feasible.
- Regression: backup export/restore preserves settings; simulator/subjects/progress unaffected.
- Manual browser smoke (after implementation): save settings, reload, restore backup containing different settings, confirm UI reflects restored values.

## 6. Acceptance criteria
- Profile loads settings from IndexedDB (defaults when missing).
- Saving valid settings persists them and survives reload.
- Invalid passing mark/target grade is blocked with clear error.
- Grading scale remains store-only; no transmutation behavior added.
- Backup export/restore includes and restores settings correctly.
- Layout no longer claims "Sample data for review".
- No regressions in automated tests/typecheck/build.
- No unrelated UI redesign.

## 7. Risks and dependencies
- **Risk:** wiring target/passing mark into pages could silently change user-visible behavior. Mitigation: require explicit decision; limit first pass to persistence + clearly defined consumers.
- **Risk:** cross-page stale settings after save (hooks load on mount). Mitigation: minimal event/refresh mechanism or accept reload-on-navigation; avoid broad state refactor.
- **Dependency:** Stage 8A decisions approved.
- **Dependency:** existing Stage 7B-1 QA artifacts preserved.

## 8. Decisions requiring user approval (blocking where noted)

1. **Should Profile settings actually persist to IndexedDB in v1?** (Blocking)
   - Choices: (A) Persist now (recommended). (B) Keep sample-only/local UI state.
   - Impact: A fixes misleading UI and aligns with existing settingsRepo/backup; B leaves known trust gap.
   - Recommendation: **A**.

2. **What should "Grading scale" do in v1?** (Blocking)
   - Choices: (A) Store preference only; show label/selection but no grade conversion anywhere (recommended, matches approved decision). (B) Apply Philippine transmutation/conversion.
   - Impact: B is a product/engine change and contradicts approved store-only decision.
   - Recommendation: **A**.

3. **How should "Target grade" be used?** (Blocking)
   - Choices: (A) Persist as preference and use as default for Simulator target only (recommended minimal integration). (B) Persist but do not use anywhere yet. (C) Also use in Progress/SubjectDetails target indicators.
   - Impact: C expands scope into UI/calculation presentation and needs design/behavior decisions.
   - Recommendation: **A** (or B if you want smallest change).

4. **How should "Passing mark" be used?** (Blocking)
   - Choices: (A) Persist only; no pass/fail UI changes yet (recommended). (B) Add pass/fail indicators across Progress/SubjectDetails/Home.
   - Impact: B adds new behavior/UI semantics across multiple screens.
   - Recommendation: **A** for Stage 8A.

5. **Should Stage 8A include Layout copy cleanup ("Sample data for review")?** (Non-blocking)
   - Choices: (A) Yes, include (recommended). (B) Defer.
   - Impact: tiny safe copy fix.
   - Recommendation: **A**.

## 9. Explicit out-of-scope work (defer)
- Real-device PWA install/mobile QA (separate QA pass/checklist).
- Full screen-reader audit.
- Settings-driven pass/fail badges or transmutation.
- Global state manager/refactor.
- CI/lint pipeline.
- README/docs polish beyond Stage 8A report (can be separate small docs task).
- Stage 8B+ feature work.

## 10. Follow-up stages after 8A (proposed)
- **Stage 8B — Real-device PWA QA checklist & evidence** (manual, no code unless defects found).
- **Stage 8C — Accessibility and copy polish pass** (bounded, evidence-driven).
- **Stage 8D — Final v1 stabilization/release checklist** (docs, QA signoff, optional CI).

(Each requires separate approval.)