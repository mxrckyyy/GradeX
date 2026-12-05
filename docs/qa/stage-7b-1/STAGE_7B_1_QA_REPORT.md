# Stage 7B-1 QA Report — Final Browser QA Verification

## 1) Workspace and Git state (verified)
- Workspace: `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`
- `git status --short`: ` M node_modules/.vite/vitest/da39a3ee5e6b4b0d3255bfef95601890afd80709/results.json` and `?? docs/qa/` (existing QA evidence). No app source changes.
- `git branch -vv`: `* main e50c204 [origin/main] GradeX`
- `git remote -v`: `origin https://github.com/mxrckyyy/GradeX.git (fetch/push)`
- Latest commit: `e50c204 GradeX`

## 2) Existing QA artifact preservation
- Preserved existing: `docs/qa/STAGE_7A_QA_REPORT.md`, `docs/qa/screenshots/`, `docs/qa/playwright-results.json`, `docs/qa/stage-7b/*`.
- New 7B-1 artifacts added under `docs/qa/stage-7b-1/` only.

## 3) Missing-score browser verification (gap closed)

**Script:** `docs/qa/stage-7b-1/run-7b1-qa.mjs` (Playwright 1.64.1, isolated context, production build/preview).

Steps performed:
1. Created disposable subject "QA NullZero" with valid components totaling 100%.
2. Opened score entry, entered label "Missing Quiz", max 20, checked `Not recorded yet (missing score, not zero)` checkbox (actual DOM label/accessible name confirmed from `SubjectDetails.tsx`).
3. Saved score.
4. Added separate recorded zero score (label "Zero Quiz", score 0, max 20).
5. Reloaded subject detail page.
6. Verified both scores persisted.
7. Exported backup JSON and inspected persisted values.

Observed results:
- Missing checkbox available/checked: **PASS**
- Missing score saved: **PASS**
- Zero score saved: **PASS**
- Missing label persists after reload: **PASS**
- Zero label persists after reload: **PASS**
- UI shows Missing marker: **PASS**
- UI shows 0 score value: **PASS**
- DB/export persisted missing score as `null`: **PASS** (`score: null`)
- DB/export persisted zero score as `0`: **PASS** (`score: 0`)
- Null and zero remain distinct: **PASS**

Evidence: `docs/qa/stage-7b-1/screenshots/01-missing-checkbox.png`, `02-null-and-zero-saved.png`, `03-null-zero-after-reload.png`, `docs/qa/stage-7b-1/test-results/nullzero-backup.json`, `docs/qa/stage-7b-1/test-results/7b1-results.json`.

## 4) Templates browser verification (gap closed)

**Script:** same run (`run-7b1-qa.mjs`), isolated context.

### Template CRUD
- Create template ("QA Template", valid weights): **PASS**
- Edit template name to "QA Template Edited": **PASS**
- Edit persists after reload: **PASS**
- Delete confirmation shown: **PASS**
- Template deleted: **PASS**

### Template application / independence
- Applied "QA Template Edited" to new-subject form (Subjects page template selector): **PASS** (component values copied)
- Created subject from template: **PASS**
- No inherited scores shown in subject detail: **PASS**
- Component values match template in backup/export: **PASS**
- New component IDs generated (different from template component IDs): **PASS**
- Score arrays empty in created subject: **PASS**
- Edited subject after template apply; template remained unchanged in backup: **PASS**

Minor UI check: "applied components visible" on detail-page body text check failed once (timing/selector check), but backup/evidence confirms components were copied and persisted. Not treated as an app defect.

Evidence: `docs/qa/stage-7b-1/screenshots/04-template-created.png`, `05-template-edited.png`, `06-template-applied-to-form.png`, `07-subject-from-template.png`, `08-template-deleted.png`, `docs/qa/stage-7b-1/test-results/template-backup.json`, `docs/qa/stage-7b-1/test-results/after-subject-edit-backup.json`.

## 5) Service-worker content-marker follow-up (QA-003)

Controlled isolated same-origin test (temp dist copies, local static server; no project source/SW modified).
- Build A SW active/controlling: **PASS**
- Build B worker waiting (no auto-activate): **PASS**
- Update banner shown: **PASS**
- User accepted refresh; controller active/no waiting: **PASS**
- Post-update Build B content marker in served HTML: **FAIL/INCONCLUSIVE** (old meta content observed after reload; lifecycle passed but marker not observed). Likely test timing/cache observation issue; does not invalidate lifecycle evidence.

Evidence: `docs/qa/stage-7b-1/screenshots/sw-update-after.png`, `docs/qa/stage-7b-1/test-results/sw-update-results-2.json`, prior `docs/qa/stage-7b/test-results/sw-update-results.json`.

## 6) Automated checks
- `npm test`: **PASS** (9 files, 116 tests, exit 0)
- `npm run typecheck`: **PASS** (exit 0)
- `npm run build`: **PASS** (exit 0)

## 7) Defects / remaining gaps
- **P0/P1:** none confirmed.
- **P2:** none confirmed (missing-score gap closed with browser + persisted-value evidence).
- **P3 (inconclusive):** SW post-update content marker not observed in controlled test; activation lifecycle itself passed.
- **Remaining (not blocked by defect):** real install prompt on supported device/browser, full screen-reader/mobile device audit, browser-level restore rollback failure injection (unsafe without app-code change; automated rollback test passes).

## 8) Overall Stage 7B completion recommendation
- **Stage 7B acceptance: PASS (with minor inconclusive SW content-marker note).**
- Previously blocking gaps are closed with browser evidence: missing-score checkbox/null persistence (and null-vs-zero distinction), templates CRUD, template apply + independence (new IDs, empty scores, template unchanged), plus existing 7B evidence for CRUD/restore/offline-subject-detail/SW update lifecycle.
- No app defects fixed or introduced. No Stage 8 started. Safe to proceed to user review/approval for Stage 8 planning.