# Stage 8E Real-Device PWA QA Report — Gradex v1

## Audit date
- 2026-03-13

## Workspace and Git baseline
- Workspace: `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`
- Repo: `https://github.com/mxrckyyy/GradeX.git`
- Branch/upstream: `main` -> `origin/main`
- HEAD: `47fbfbb add functionality and review PWA readiness`
- Baseline confirmed before QA actions:
  - Protected staged index-only deletions present: `dist/` (8 files) + `node_modules/` (5721 files)
  - Local `dist/` and `node_modules/` directories present
  - Pre-existing untracked deliverables present: `README.md`, `docs/architecture/STAGE_8B_PROPOSED_IMPLEMENTATION_PLAN.md`, `docs/architecture/STAGE_8B_RELEASE_READINESS_REPORT.md`, `docs/architecture/STAGE_8D_ACCESSIBILITY_AUDIT_REPORT.md`, `docs/qa/stage-8d/`
  - Pre-existing unstaged code/doc changes present from prior Stage 8D work: `src/components/PwaStatus.tsx`, `src/components/ui.tsx`, `src/pages/Profile.tsx`, `src/pages/Simulator.tsx`, `src/pages/SubjectDetails.tsx`, `src/pages/Subjects.tsx`, `docs/architecture/PHASE_3_ROADMAP.md`
- No app source files modified during Stage 8E.

## Scope / constraints
- Stage 8E is verification-only. No application behavior, UI, DB schema, backup/restore, SW, manifest, routing, or dependency changes were made.
- No commit/push/deploy/Git-history changes performed.
- No destructive Git commands used. Protected Stage 8C staged deletions were not unstaged/reversed.

## Device/browser/OS availability matrix

| Device | Browser | OS/version | Access status | Test status |
|---|---|---|---|---|
| Android phone | Chrome | Not available (no device/ADB) | Unavailable | BLOCKED — DEVICE NOT AVAILABLE |
| iPhone/iPad | Safari | Not available | Unavailable | BLOCKED — DEVICE NOT AVAILABLE |
| Desktop (this machine) | Browser automation (Playwright) | Not installed | Unavailable for interactive UI automation | BLOCKED — TOOL NOT AVAILABLE |
| Desktop (this machine) | PowerShell HTTP + local Vite preview | Windows (exact browser version not exercised) | Available for limited HTTP smoke only | PARTIAL (HTTP smoke only) |

## Exact test origin(s)
- `http://127.0.0.1:4173` — local production preview (`npm run preview` / Vite preview) used for limited desktop HTTP smoke.
- No HTTPS production/staging origin tested.
- No real-device origin tested.

## Test results summary

| Area | Status | Evidence / notes |
|---|---|---|
| Android Chrome install/launch | BLOCKED | No Android device/ADB available |
| iOS Safari A2HS/launch | BLOCKED | No iOS device available |
| Offline launch/navigation (real device) | BLOCKED | No real device/network-control test performed |
| IndexedDB persistence (real device) | BLOCKED | No real device test performed |
| Backup export/restore (real device/file picker) | BLOCKED | No real device/file picker test performed |
| Service-worker update lifecycle (real device/browser controlled) | BLOCKED | No browser automation/real device update simulation performed |
| Essential mobile accessibility/touch interactions | BLOCKED | No real device/touch/AT session performed |
| Desktop regression smoke (interactive browser) | BLOCKED | No Playwright/browser automation installed |
| Desktop HTTP production-preview smoke | PASS (limited) | `docs/qa/stage-8e/desktop-http-smoke.json` — root/manifest/sw/icon/SPA route returned HTTP 200 on localhost preview |
| Automated tests/typecheck/build | PASS | See Automated verification |

## 1) Android Chrome QA checklist
Status: **BLOCKED — DEVICE NOT AVAILABLE**

Not executed (all): install flow, launcher icon launch, standalone presentation, route navigation on device, temporary QA data creation/persistence, airplane-mode offline launch/navigation, backup export/restore on Android file system, service-worker update prompt/refresh behavior.

Reason: no physical Android device and no ADB/remote debugging available in this environment.

## 2) iOS Safari QA checklist
Status: **BLOCKED — DEVICE NOT AVAILABLE**

Not executed (all): Safari Add to Home Screen, Home Screen launch/standalone behavior, IndexedDB persistence across relaunch, offline relaunch, iOS file picker backup/restore, iOS SW update behavior.

Reason: no iPhone/iPad available.

## 3) Offline launch and navigation
Status: **BLOCKED** for real-device/PWA verification.

What was checked (limited): Vite preview served `/` and SPA route `/subjects` with HTTP 200 after build (localhost HTTP smoke only). This does **not** prove service-worker install/activate, cache population, airplane-mode launch, or offline navigation.

## 4) IndexedDB data persistence
Status: **BLOCKED** for real-device verification.

No real browser/device session was exercised. Prior automated/data-layer evidence exists in earlier stages (not re-run as device QA): IndexedDB schema/services tested in Vitest suites; Stage 7/7A/7B browser QA previously recorded in project reports (historical evidence, not Stage 8E real-device proof).

## 5) Backup and restore
Status: **BLOCKED** for real-device/file-picker verification.

No export/import performed in real browser/device context. No destructive restore attempted. Prior automated backup tests pass in `npm test` (backup service tests included in 10-file suite), but this is not a real-device file-picker signoff.

## 6) Service-worker update lifecycle
Status: **BLOCKED**.

No controlled two-build browser test executed. SW code inspected previously in Stage 7 report and current `public/sw.js` confirms versioned cache `gradex-shell-v1` and `SKIP_WAITING` message handling, but lifecycle behavior was not executed in this Stage 8E environment.

## 7) Accessibility manual smoke test
Status: **BLOCKED** (real AT/manual device pass not executed).

- Keyboard-only manual pass: **NOT TESTED** (no interactive browser automation/session).
- Screen reader (NVDA/VoiceOver/TalkBack): **NOT TESTED** (no AT session available/used).
- Touch/responsive interaction on real device: **BLOCKED**.

Stage 8D code-audit fixes remain documented in `docs/architecture/STAGE_8D_ACCESSIBILITY_AUDIT_REPORT.md`; this is source-audit evidence, not real AT/device signoff.

## 8) Desktop regression smoke tests
Status: **PARTIAL / LIMITED**.

- Interactive desktop browser regression: **BLOCKED** (no Playwright/browser automation).
- HTTP smoke via Vite preview (localhost): **PASS (limited)** for root, manifest, SW, icon, SPA route (`/subjects`) — see `docs/qa/stage-8e/desktop-http-smoke.json`.
- No claim of visual/layout/interaction correctness from HTTP smoke.

## 9) Automated verification (executed)

| Command | Result |
|---|---|
| `npm test` | PASS — 10 test files, 122 tests passed |
| `npm run typecheck` | PASS |
| `npm run build` | PASS — production build completed (`vite v8.4.1`) |

## Evidence files
- `docs/architecture/STAGE_8E_REAL_DEVICE_PWA_QA_REPORT.md` (this report)
- `docs/qa/stage-8e/desktop-http-smoke.json` (limited localhost preview HTTP smoke)
- Historical evidence (not Stage 8E real-device): `docs/qa/stage-8d/contrast-and-audit-evidence.json`, `docs/architecture/STAGE_7_IMPLEMENTATION_REPORT.md`, `docs/architecture/STAGE_8D_ACCESSIBILITY_AUDIT_REPORT.md`

No personal information, real academic records, or sensitive files stored.

## Findings by severity
| ID | Severity | Finding | Status | Release impact | Recommendation |
|---|---|---|---|---|---|
| 8E-001 | P1 (release signoff blocker) | Real-device Android Chrome PWA QA not executed | BLOCKED | Cannot confirm install/offline/data/file-picker/update behavior on real Android | Run user-executed Android checklist on real device over authorized HTTPS/origin; capture evidence |
| 8E-002 | P1 (release signoff blocker) | Real-device iOS Safari A2HS/offline QA not executed | BLOCKED | Cannot confirm iOS install/offline/file-picker behavior | Run user-executed iOS Safari checklist; record limitations |
| 8E-003 | P2 | Real screen-reader manual smoke (NVDA/VoiceOver/TalkBack) not executed | NOT TESTED | Accessibility barriers may remain despite code fixes | Run focused AT smoke per Stage 8D checklist |
| 8E-004 | P2 | Interactive desktop browser regression automation unavailable | BLOCKED | Visual/interaction regressions not ruled out by automation | Run manual desktop smoke or Playwright in a separately approved environment |
| 8E-005 | P3 | Service-worker update lifecycle not re-verified in controlled browser session this stage | BLOCKED | Update UX regression risk remains unverified in current build | Execute controlled two-build SW update test on desktop/Android |

No new application defects were observed during limited HTTP smoke/automated checks.

## Blocked / untested items (explicit)
- BLOCKED: Android install/standalone/offline/persistence/backup/restore/SW update/touch.
- BLOCKED: iOS A2HS/standalone/offline/persistence/backup/restore/SW update/touch.
- BLOCKED: interactive browser automation regression.
- NOT TESTED: NVDA/VoiceOver/TalkBack manual smoke.
- NOT TESTED: real 375x812 / 390x844 / 1366x768 / 1440x900 interactive layout verification.

## User-run real-device checklist (required for signoff)

### Preconditions
- Use temporary QA data only (e.g., subject named "QA TEST SUBJECT — DELETE ME").
- Use an authorized HTTPS test origin for install tests (localhost is not sufficient for real-device install signoff).
- Record device model, OS version, browser version, origin, date/time, and screenshots.

### Android Chrome (mandatory before v1)
1. Open Gradex origin in Chrome; confirm load.
2. Install PWA (menu/install prompt). Launch from launcher icon. Confirm standalone, icon/name, navigation.
3. Create temp subject + component + recorded score + a zero score. Navigate away/close/reopen app; confirm persistence.
4. While online, load all main routes. Enable airplane mode. Relaunch app; navigate Home/Subjects/Progress/Simulator/Templates/Profile and open temp subject. Confirm local data visible and no false network-only content.
5. Export backup JSON; confirm file saved and readable. Run restore preview with valid backup; confirm warning and explicit confirmation. Only complete restore in isolated QA context; verify restored data and null-vs-zero distinction.
6. With controlled new build, verify update banner appears, waiting worker does not auto-activate, "Refresh to update" applies once, no reload loop, data remains.
7. Quick accessibility/touch: focus/keyboard (if available), TalkBack smoke (labels/dialogs/status), touch targets/scroll/no horizontal overflow.

### iOS Safari (mandatory for full cross-platform signoff; if unavailable keep outstanding)
1. Open origin in Safari. Add to Home Screen. Launch; confirm standalone/name/icon/navigation.
2. Repeat temp data + close/reopen persistence.
3. Repeat offline relaunch/navigation checks.
4. Test backup export and restore via iOS Files picker; note any platform differences.
5. Test update notification/refresh behavior if possible.
6. VoiceOver smoke: nav labels, headings, form labels, dialogs, status messages.

### Desktop manual smoke (if no automation)
- Open built preview/authorized origin in Chrome/Edge. Check routes `/`, `/subjects`, `/progress`, `/simulator`, `/templates`, `/profile`, unknown route fallback.
- Create/edit/delete temp subject/component/score; verify template/profile settings persistence; simulator behavior; backup preview.
- Keyboard-only pass (Tab/Shift+Tab/Escape/focus return/skip link).

## Final Git status (after Stage 8E report/evidence creation)
- Protected staged deletions remain: `dist/` (8) and `node_modules/` (5721) index-only deletions.
- Unstaged modified (pre-existing Stage 8D/roadmap): `docs/architecture/PHASE_3_ROADMAP.md`, `src/components/PwaStatus.tsx`, `src/components/ui.tsx`, `src/pages/Profile.tsx`, `src/pages/Simulator.tsx`, `src/pages/SubjectDetails.tsx`, `src/pages/Subjects.tsx`.
- Untracked preserved: `README.md`, `docs/architecture/STAGE_8B_PROPOSED_IMPLEMENTATION_PLAN.md`, `docs/architecture/STAGE_8B_RELEASE_READINESS_REPORT.md`, `docs/architecture/STAGE_8D_ACCESSIBILITY_AUDIT_REPORT.md`, `docs/qa/stage-8d/`.
- New Stage 8E artifacts (untracked): `docs/architecture/STAGE_8E_REAL_DEVICE_PWA_QA_REPORT.md`, `docs/qa/stage-8e/`.
- No files staged. No commit/push/deploy.

## Scope confirmation
- No application source behavior changed.
- No grading formulas/data schema/backup format/service worker/manifest/routes/dependencies changed.
- No destructive Git commands used. No protected deletions reversed.
- No QA evidence overwritten.
- TagnaGrado untouched.

## v1 release signoff recommendation
**DO NOT SIGN OFF Gradex v1 yet.**

Reason: real-device PWA QA is mandatory before v1 release and is currently BLOCKED (no Android/iOS devices available). Desktop automated checks passed and limited localhost preview HTTP smoke passed, but these do not substitute for real-device install/offline/IndexedDB persistence/file-picker/update verification.

**Release-blocking before signoff:** complete Android Chrome real-device checklist (mandatory) and iOS Safari checklist (required for full cross-platform signoff; otherwise explicitly document iOS as outstanding risk). After real-device evidence is captured, re-evaluate signoff, then proceed to Stage 9 (CI/CD/Vercel) only with explicit approval.
