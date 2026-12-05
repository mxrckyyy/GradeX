# Stage 8B Proposed Implementation Plan — Gradex v1 Final Stabilization

## 1. Recommended next stage
**Stage 8C — Repository Hygiene & Release Documentation (no app behavior changes)**

**Why first:** The repo is functionally green, but tracked generated artifacts (`dist/`, historically tracked `node_modules/`) create release noise and accidental dirtied working trees during normal verification. README is missing. This stage is low-risk, does not touch app behavior, and makes subsequent QA/release steps cleaner.

## 2. Stage breakdown (separately approvable)

### Stage 8C — Repo hygiene & release docs (recommended first)
**Scope**
- Decide and execute tracked-artifact cleanup policy (explicit approval required).
- Keep `.gitignore` rules (already present) and align tracked index with policy.
- Add `README.md` (product, setup, scripts, PWA install, local data/backup notes, limitations).
- Add release checklist doc (optional small).

**Out of scope**
- No app source/feature/UI/DB/SW changes.
- No dependency upgrades.

**Files/modules likely affected**
- `.gitignore` (only if needed)
- `README.md` (new)
- `docs/release/*` (optional)
- Git index only for approved untracking (`dist/`, `node_modules/`) — explicit approval required

**Acceptance criteria**
- `git status` clean after normal build/test (per agreed policy).
- README accurate and complete.
- No app behavior changes; tests/typecheck/build still pass.

**Risks/dependencies**
- Untracking `node_modules/`/`dist/` creates large history change and requires team/user agreement.
- Must not delete local files; use index-only untracking if approved.

### Stage 8D — Accessibility audit & fixes (after 8C)
**Scope**
- Run focused a11y audit (keyboard-only, focus-visible, modal flows, form errors, contrast checks).
- Fix only verified issues; no redesign.
- Add/manual checklist for screen reader smoke.

**Acceptance criteria**
- No keyboard trap regressions; focus visible; dialogs labeled/managed; contrast issues addressed or documented.

### Stage 8E — Real-device PWA QA (manual/user-assisted)
**Scope**
- Android Chrome + iOS Safari install/offline/backup-restore/update checks.
- Record evidence in `docs/qa/`.

**Acceptance criteria**
- Install/open offline/restore/update behaviors verified or defects logged.

### Stage 8F — Final release signoff
**Scope**
- Confirm all P0/P1 closed, README/docs complete, QA evidence linked, build/tag/release notes prepared.

## 3. Implementation sequence (8C)
1. Get explicit approval for tracked-artifact policy (`dist/` and/or `node_modules/` untrack).
2. Inspect tracked file counts and impact.
3. If approved, perform index-only untrack in a dedicated commit later (not in this planning phase).
4. Draft README.
5. Run tests/typecheck/build.
6. Verify `git status` behavior matches policy.

## 4. Test strategy
- 8C: `npm test`, `npm run typecheck`, `npm run build`; confirm no app diffs.
- 8D: automated a11y checks where possible + manual keyboard/screen-reader checklist.
- 8E: real-device manual checklist (user participation required).

## 5. Acceptance criteria (overall v1)
- P0/P1 resolved.
- Settings/profile/simulator/backup/PWA behaviors verified (already mostly verified).
- Real-device PWA smoke completed or explicitly waived.
- README present.
- Repo hygiene policy applied.
- Clean release build.

## 6. Manual tests requiring user participation
- Android/iOS install and offline launch.
- Mobile backup restore from Files/Downloads.
- Screen-reader smoke on real assistive tech.

## 7. Decisions requiring approval
1. Approve Stage 8C as next stage?
2. Approve index-only untracking of tracked `dist/` files?
3. Approve index-only untracking of tracked `node_modules/` files? (large but recommended)
4. Require real-device QA signoff for v1?
5. README included in 8C?

## 8. Explicit out of scope
- New features, redesign, formula changes, schema migration, auth/cloud, dependency upgrades.