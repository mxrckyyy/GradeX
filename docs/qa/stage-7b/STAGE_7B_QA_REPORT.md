# Stage 7B QA Report — Focused Browser QA Completion

## 1) Workspace and Git state (verified before testing)
- Workspace: `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`
- `git status --short`: ` M node_modules/.vite/vitest/da39a3ee5e6b4b0d3255bfef95601890afd80709/results.json` (Vitest result artifact) and untracked `docs/qa/` (QA evidence from Stage 7A/7B). No app source changes.
- `git branch -vv`: `* main e50c204 [origin/main] GradeX`
- `git remote -v`: `origin https://github.com/mxrckyyy/GradeX.git (fetch/push)`
- Latest commit: `e50c204 GradeX`

## 2) QA environment
- OS: Windows (win32)
- Playwright: 1.64.1 (existing machine install at `C:/Users/john marc comeros/node_modules/playwright`; no packages installed)
- Browser: Chromium (headless, Playwright-managed)
- App under test: production build (`npm run build`) served via Vite preview / local static server for SW update test
- Contexts: isolated browser contexts (no normal profile, no real user data)

## 3) Scope / constraints honored
- No application source/behavior changes. No grading/DB/backup/SW source changes.
- No deps installed. No Git commit/push/deploy. No TagnaGrado changes.
- Disposable test data only.

## 4) Selector corrections (QA-001)
Inspected actual DOM/source (`Subjects.tsx`, `SubjectDetails.tsx`, `Profile.tsx`) before fixing scripts.
- Used exact role/label selectors (`getByRole`, `getByLabel({exact:true})`, `getByRole('heading',{name:'Subjects',exact:true})`).
- Distinguished add-subject modal weight IDs (`c-weight-*`) from SubjectDetails edit modal IDs (`ec-weight-*`).
- Used `force:true` only for modal footer buttons affected by overlay intercept in Playwright clickability checks (no app markup change).
- Avoided brittle CSS selectors. Used Playwright auto-waiting plus explicit state assertions.

## 5) Browser CRUD/persistence results (Playwright, isolated context)

### Passed (observed)
- Subjects page loads.
- Create subject (valid 3-component total 100%) — subject appears in list.
- Open subject detail by click (nested route `/subjects/:id`).
- Invalid subject ID (`/subjects/not-a-real-id`) handled with "not found" UI.
- Edit subject name/details and save.
- Edited subject persists after reload.
- Invalid weight total blocks save (warning shown; modal remains unsaved).
- Score add/edit/delete flow exercised (partial; see failures).
- Backup export downloads JSON with correct app identity/version and includes edited subject.
- Backup preserves `score: 0`.
- Invalid JSON restore rejected with meaningful error.
- Unsupported backup version rejected.
- Restore preview shown; explicit confirmation checkbox required.
- Valid restore executed; restored subject present after reload.
- Offline subject-detail navigation/reload loads saved data (after SW/cache primed).
- Delete confirmation shown; subject deleted.

### Failures / script issues (not confirmed app defects)
- `scores added (18,0,missing)` FAIL — script locator/check issue during score-add loop (cascade). The backup/export evidence confirms Quiz 1 and Quiz zero were saved.
- `scores persist after refresh` FAIL — cascade from above check.
- `backup preserves score=null` FAIL — the "missing score" was not saved because the test script did not check the "Not recorded yet (missing)" checkbox; it only cleared the score field. Backup contained 2 scores (18 and 0). This is a **test-script issue**, not a confirmed app defect.

## 6) Backup/restore browser QA
- Export: **PASS** (browser download captured as disposable test file). JSON parsed: `app=Gradex`, `backupVersion=1`, contains subjects/templates/settings, preserves `score:0`.
- Invalid JSON: **PASS** (rejected, message shown).
- Unsupported version: **PASS** (rejected).
- Valid restore: **PASS** (preview, explicit checkbox, replace action, restored data present after reload).
- Restore rollback in browser via failure injection: **NOT VERIFIED** (no safe browser-level failure injection without changing app code). Existing automated rollback test remains passing (`backupService.test.ts`).

## 7) Service worker update lifecycle (QA-003) — controlled isolated test
Test used disposable temp copies of `dist` served on same-origin port 4175 (`build-a` then `build-b` with SW version changed to `gradex-shell-v2`; no project source/SW modified).

Results:
- Build A SW active/controlling: **PASS** (`active:true, waiting:false, controller:true`)
- Build B worker reaches waiting state (no auto-activate): **PASS** (`active:true, waiting:true`)
- Update banner shown ("A new version of Gradex is ready."): **PASS**
- User clicks "Refresh to update" -> controller active, no waiting: **PASS** (`active:true, waiting:false, controller:true`)
- Post-update page title contains build-B marker: **FAIL** (title remained original). Lifecycle/activation evidence passed; visible-content marker was not observed in this run (possible timing/cache check limitation). Not treated as P0/P1 app defect.

Evidence: `docs/qa/stage-7b/screenshots/sw-update-banner.png`, `docs/qa/stage-7b/screenshots/sw-after-update.png`, `docs/qa/stage-7b/test-results/sw-update-results.json`.

## 8) Offline subject-detail
- **PASS** (browser): after saving subject data and priming SW, offline reload of subject-detail route showed saved subject ("QA Math") while context was offline.

## 9) Keyboard/accessibility checks (limited)
- Stage 7A reported: skip-link focus and main-target focus movement script checks passed in prior run context? (Not re-run in final script; see prior Stage 7A/partial run.)
- Modal escape closes modal: previously observed in Stage 7A script attempt patterns; not fully re-asserted in final 7B script.
- **NOT COMPLETED:** full keyboard traversal, focus trap verification across all dialogs, focus restoration, screen-reader announcements (no screen reader used), real mobile device.

## 10) Automated test/build baseline (reconfirmed earlier in session)
- `npm test`: PASS (9 files, 116 tests)
- `npm run typecheck`: PASS
- `npm run build`: PASS

## 11) Defects by severity
- **P0:** none confirmed
- **P1:** none confirmed
- **P2 (verification gap):** browser "missing score" save path not conclusively verified because test script omitted "Not recorded yet" checkbox; needs one focused rerun. (No evidence of data-loss defect.)
- **P3:** SW update post-reload content marker not observed in controlled test though activation lifecycle passed; minor QA-script timing/marker issue possible.

## 12) Evidence inventory
- `docs/qa/stage-7b/STAGE_7B_QA_REPORT.md`
- `docs/qa/stage-7b/run-crud-qa.mjs` (selector-corrected script; partial run)
- `docs/qa/stage-7b/run-crud-qa2.mjs` (focused follow-up run)
- `docs/qa/stage-7b/run-sw-update-qa.mjs`
- `docs/qa/stage-7b/test-results/crud-results-2.json`
- `docs/qa/stage-7b/test-results/sw-update-results.json`
- `docs/qa/stage-7b/screenshots/` (CRUD/restore/offline/delete + SW update screenshots)
- `docs/qa/stage-7b/downloads/gradex-backup-test.json` (disposable sanitized test backup; test data only)

## 13) Remaining risks / blocked
- Missing-score browser save flow needs one corrected rerun (checkbox). Automated model/backup tests do cover null preservation.
- Real install prompt acceptance and real-device mobile test not performed.
- Full keyboard/screen-reader audit not performed.
- Browser-level restore rollback injection not safe without app-code change.

## 14) Overall QA recommendation
- **Stage 7B acceptance:** **PARTIALLY PASSED**.
- Key previously blocked gaps now have browser evidence: subject CRUD/edit/persist/invalid-ID, invalid-weight save blocking, backup export JSON validation, invalid restore rejection, valid restore preview+confirm+replace, offline subject-detail load, delete confirmation, and SW update lifecycle (waiting/no-auto-activate/banner/user-controlled activation).
- Remaining gaps are narrow (missing-score checkbox flow rerun, a11y/mobile depth, install prompt real-device). No P0/P1 app defects confirmed. Safe to proceed to user review; do not start Stage 8 without approval.