# Stage 8D Accessibility Audit Report — Gradex v1

## Audit date
- 2026-03-13

## Workspace and Git baseline
- Workspace: `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`
- Repo: `https://github.com/mxrckyyy/GradeX.git`
- Branch/upstream: `main` -> `origin/main`
- HEAD at audit start: `47fbfbb add functionality and review PWA readiness`
- Initial `git status --short` (before Stage 8D changes):
  - Staged index-only deletions (protected, Stage 8C): `dist/` (8 files) + `node_modules/` (5721 files)
  - Untracked: `README.md`, `docs/architecture/STAGE_8B_PROPOSED_IMPLEMENTATION_PLAN.md`, `docs/architecture/STAGE_8B_RELEASE_READINESS_REPORT.md`
- No unexpected tracked modifications at audit start.

## Audit scope
Routes/components inspected (source + code-level interaction audit):
- Routes: `/` (Home), `/subjects`, `/subjects/:id`, `/subjects/:id/simulator` (Simulator route), `/simulator`, `/progress`, `/templates`, `/profile`, fallback `* -> /`
- Shared/reusable: `src/components/Layout.tsx`, `src/components/ui.tsx` (Button/Field/Input/Select/ProgressBar/Modal/EmptyState/SectionHeader), `src/components/PwaStatus.tsx`, `src/App.tsx`, `src/index.css`
- PWA/status UI: offline/online/update/install banners
- Dialogs/forms reviewed: add/edit/delete subject, component draft fields, add/edit/delete score, template create/edit/delete, backup restore confirm, profile settings save

## Methodology and tools
- Static source inspection of routes/components/styles.
- Keyboard/semantics audit by code-path review (focus management, dialog behavior, labels, live regions, landmarks).
- WCAG contrast ratio calculations via Node script using measured token hex values (recorded in `docs/qa/stage-8d/contrast-and-audit-evidence.json`).
- Automated regression/build checks: `npm test`, `npm run typecheck`, `npm run build`.
- Not run (environment/tooling limitation): Playwright/axe browser automation, NVDA, VoiceOver, TalkBack, real-device touch QA.

## Keyboard accessibility findings
- **Verified good:** skip link present (`Layout.tsx`), main target focusable (`tabIndex={-1}`), desktop/mobile nav links keyboard reachable with visible labels and `aria-current`.
- **Verified good:** shared `Modal` traps Tab/Shift+Tab within dialog, closes on Escape, restores focus to prior element on close (`ui.tsx`).
- **Verified good:** native buttons/inputs/selects/links used for primary actions; icon-only controls have accessible names (dialog close, dismiss install, edit/delete icon actions).
- **Fixed:** shared `Button` defaulted to `type="submit"`; changed default to `type="button"` to prevent accidental form submission/focus surprises when buttons are used in forms.
- **Not fully testable here:** end-to-end keyboard-only browser pass across all routes/modals and real mobile keyboard behavior (manual verification required).

## Screen-reader semantic findings
- **Verified good:** page landmarks (`main`, nav labels), heading structure generally present (`h1` page titles), modal `role="dialog"` + `aria-modal="true"` + `aria-labelledby`.
- **Verified good:** status/error messages use `role="status"`/`role="alert"` in key flows (load errors, save notices, backup validation errors).
- **Fixed:** PWA offline banner text was garbled (`You�...re offline...`) due encoding artifact; corrected to clean readable text.
- **Fixed:** `Modal` now sets `aria-describedby` when description exists.
- **Fixed:** `ProgressBar` now exposes `role="progressbar"` with `aria-valuenow/min/max/valuetext` and label (previously visual-only with sr-only text).
- **Fixed:** Profile grading-scale control group now has explicit group semantics (`role="group"`, `aria-label`, `aria-describedby`) and the scale hint has an id.
- **Fixed:** added `aria-describedby` for selected hint-bearing inputs (`Profile` backup file input, `Simulator` target input, `Subjects` units/template fields, `SubjectDetails` edit units and score value).
- **Fixed:** decorative icons in touched controls marked `aria-hidden="true"` (modal close icon, PWA icons/dismiss icon, Profile action icons).
- **Remaining/manual:** full screen-reader announcement quality (NVDA/VoiceOver/TalkBack), rotor/landmark navigation, and dialog announcement behavior on real AT.

## Contrast measurements (WCAG 2.2 AA)
Method: computed contrast ratios from actual CSS token hex values (Node). Ratios recorded in `docs/qa/stage-8d/contrast-and-audit-evidence.json`.

Measured results (pass/fail against AA normal-text 4.5:1 / large-text 3:1):
- Text `#f5f3fa` on bg `#090810`: **18.11** (PASS)
- Secondary `#9690a5` on bg `#090810`: **6.48** (PASS)
- Muted `#7d86a5` on bg `#090810`: **5.53** (PASS)
- Secondary `#9690a5` on surface `#15121e`: **6.01** (PASS)
- Muted `#7d86a5` on surface `#15121e`: **5.12** (PASS)
- Muted `#7d86a5` on surface-muted `#1b1625`: **4.90** (PASS)
- Secondary `#9690a5` on surface-muted `#1b1625`: **5.75** (PASS)
- Placeholder `#8a859a` on surface-muted `#1b1625`: **4.97** (PASS)
- Accent-soft `#a78bfa` on bg/surface: **7.32 / 6.79** (PASS)
- Error/danger text (`#ff9a9a`, `#ff8a8a`) on surface: **9.09 / 8.14** (PASS)
- Warning/alert text (`#f6d58a`, `#fde68a`, `#fecaca`) on surface: **13.02 / 14.83 / 12.76** (PASS)
- Primary button white on `#7c3aed`: **5.70** (PASS)
- Focus indicator `#a78bfa` vs bg: **7.32** (PASS, non-text indicator contrast strong)

No token/color changes were required.

## Form and dialog findings
- **Verified good:** form fields generally have visible labels; many inputs use `htmlFor`/`id` pairs.
- **Verified good:** restore confirmation uses explicit checkbox + confirmation button; destructive actions use confirmation dialogs.
- **Verified good:** modal dialogs have titles/descriptions and keyboard escape/close behavior.
- **Fixed:** hint text association for selected fields (see semantics fixes above).
- **Not changed (scope):** validation rules/messages/business logic unchanged. Some validation remains page-level (not inline per-field) but is announced via alert/status regions.
- **Manual check still needed:** screen-reader announcement timing/verbosity for dynamic save/restore/error states.

## Responsive/touch findings
- **Verified by code:** mobile bottom nav items use min-height 52px and visible labels; buttons have min-height 44px (`.btn`).
- **Fixed:** PWA install-dismiss control was too small (6px padding, 14px icon). Increased to min 44x44 touch target.
- **Not fully testable here:** real-device touch behavior at 375x812/390x844 and desktop 1366x768/1440x900 interaction QA; no browser screenshot run in this environment.
- **Risk:** some dense icon buttons in tables/rows (e.g., score row icon actions) rely on `.btn` sizing but should be manually confirmed on touch devices.

## Findings by severity
| ID | Severity | Area | Finding | Status | Evidence / fix |
|---|---|---|---|---|---|
| A11Y-001 | P2 | PWA status | Offline banner text garbled (encoding artifact) making message unclear for visual/SR users | Fixed | `src/components/PwaStatus.tsx` text corrected to "You're offline..." |
| A11Y-002 | P2 | Shared buttons | Default button type was implicit submit (risk of accidental form submit) | Fixed | `src/components/ui.tsx` `Button` defaults `type="button"` |
| A11Y-003 | P2 | Dialog semantics | Modal description not programmatically associated via `aria-describedby` | Fixed | `src/components/ui.tsx` `Modal` adds description id + `aria-describedby` |
| A11Y-004 | P2 | Progress semantics | Progress bars were visual-only (no progressbar role/value semantics) | Fixed | `src/components/ui.tsx` `ProgressBar` now uses `role="progressbar"` + aria values/label |
| A11Y-005 | P3 | Touch target | PWA install dismiss button below 44x44 target guidance | Fixed | `src/components/PwaStatus.tsx` min 44x44 dismiss button |
| A11Y-006 | P3 | Form semantics | Grading scale control group lacked explicit group semantics; hint not programmatically tied | Fixed | `src/pages/Profile.tsx` group `role/aria-label/aria-describedby`; hint id |
| A11Y-007 | P3 | Form semantics | Selected hint-bearing inputs lacked `aria-describedby` linkage | Fixed | `Profile.tsx`, `Simulator.tsx`, `Subjects.tsx`, `SubjectDetails.tsx` |
| A11Y-008 | P3 | SR verbosity | Decorative icons in labeled controls could be announced redundantly | Fixed (touched areas) | `ui.tsx` modal close icon, `PwaStatus.tsx`, `Profile.tsx` icons marked `aria-hidden` |
| A11Y-009 | P2 | Manual AT QA | No NVDA/VoiceOver/TalkBack verification performed | Not testable here | Manual checklist required (Stage 8E/manual QA) |
| A11Y-010 | P3 | Responsive/touch QA | No real browser/device viewport interaction run in this environment | Not testable here | Manual responsive/touch pass required |

## Fixes implemented (narrow scope)
- `src/components/ui.tsx`: Button default type; Field hint/error ids; ProgressBar semantic role/ARIA; Modal aria-describedby + decorative close icon hidden.
- `src/components/PwaStatus.tsx`: fixed garbled offline text; dismiss button type/touch target/aria-hidden icon.
- `src/pages/Profile.tsx`: grading scale group semantics + hint association; backup file hint association; decorative icons hidden.
- `src/pages/Simulator.tsx`: target hint `aria-describedby` association.
- `src/pages/Subjects.tsx`: units/template hint `aria-describedby` associations.
- `src/pages/SubjectDetails.tsx`: edit-units and score-value hint `aria-describedby` associations.

No layout redesign, no grading/business logic changes, no DB/SW/PWA behavior changes.

## Tests added or updated
- No new automated tests added (no existing a11y test harness in project; adding deps would require justification and was unnecessary for these narrow fixes).
- Existing automated suites re-run.

## Verification results
- `npm test`: **PASS** (10 files, 122 tests)
- `npm run typecheck`: **PASS**
- `npm run build`: **PASS** (`vite` production build completed)

## Known limitations / manual screen-reader checks still required
- No NVDA/VoiceOver/TalkBack run.
- No Playwright/axe browser run.
- No real-device touch pass.
- Manual checks recommended:
  1. Keyboard-only: tab through nav, open/close every modal, submit/cancel flows, confirm Escape and focus return.
  2. Screen reader: verify dialog name/description announcement, form labels/hints, alert/status announcements (save success/error, backup invalid file, restore states).
  3. Mobile (375x812/390x844): confirm no horizontal overflow and tap targets for nav, modal controls, icon actions, restore checkbox/file input.
  4. Desktop (1366x768/1440x900): verify focus visibility and modal layout.
  5. Contrast spot-check in rendered browser for gradient/transparent surfaces (tokens passed by calculation).

## Remaining accessibility risks
- Screen-reader behavior not validated on real AT (P2 process risk).
- Some icon-only actions rely on aria-label but were not manually tested with AT.
- Validation is mostly page-level; field-level error association is limited by current form pattern (no functional change made).
- Real responsive/touch verification still pending (Stage 8E/manual QA).

## Files created/modified (Stage 8D)
Created:
- `docs/architecture/STAGE_8D_ACCESSIBILITY_AUDIT_REPORT.md`
- `docs/qa/stage-8d/contrast-and-audit-evidence.json`

Modified (code, unstaged):
- `src/components/ui.tsx`
- `src/components/PwaStatus.tsx`
- `src/pages/Profile.tsx`
- `src/pages/Simulator.tsx`
- `src/pages/Subjects.tsx`
- `src/pages/SubjectDetails.tsx`

Optional roadmap status update (minimal): `docs/architecture/PHASE_3_ROADMAP.md` (if applied).

## Final Git status summary
- Protected staged deletions remain: `dist/` (8 files) and `node_modules/` (5721 files) staged as index-only deletions.
- Untracked preserved: `README.md`, `docs/architecture/STAGE_8B_PROPOSED_IMPLEMENTATION_PLAN.md`, `docs/architecture/STAGE_8B_RELEASE_READINESS_REPORT.md`.
- New untracked Stage 8D evidence/report: `docs/qa/stage-8d/` (and this report file).
- Modified unstaged code files: 6 listed above.
- No files staged by this stage. No commit/push/deploy performed.
