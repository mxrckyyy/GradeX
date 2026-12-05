# Product Discovery — Gradex

## Product
- **Name:** Gradex
- **Tagline:** Grades. Progress. Simplified.
- **Type:** Installable Progressive Web App (PWA), academic grade tracker.
- **Platform:** One shared codebase for Android mobile browsers, installed Android PWAs, desktop browsers, desktop-installed PWAs, tablet-sized screens.

## Problem / value
Students need a simple, trustworthy way to track subject grades, understand what their current standing means, and see how remaining work affects outcomes. Gradex makes grades and progress visible without accounts or cloud dependency.

## Confirmed decisions (Phase 1)

| Decision | Confirmed choice |
|---|---|
| Product | Gradex |
| Platform | Installable Progressive Web App |
| Design | Very close to supplied reference |
| Data storage | Local-only |
| Project strategy | Completely new repository |
| Development order | UI first, functionality afterward |
| Cloud accounts | Not required |
| Cloud database | Not required |

## Legacy reference (read-only)
- **Legacy app:** TagnaGrado (Android/Expo) at `C:\Users\john marc comeros\TagnaGrado` (inspected read-only). A desktop copy also exists at `C:\Users\john marc comeros\OneDrive\Desktop\TagnaGrado`; the home-directory copy was used as the source of truth for inspection.
- **Purpose of inspection:** understand real academic features, calculation rules, data structures, terminology, and workflows. No code/config was copied into Gradex.

## Verified feature inventory (evidence-based)

Evidence sources (read-only): `app/*` routes, `src/types/index.ts`, `src/engine/gradeEngine.ts`, `src/analytics/analyticsEngine.ts`, `src/store/useGradeStore.ts`, `src/utils/validation.ts`, `src/backup/backupTypes.ts`, `src/constants/index.ts`, tab/screen files.

| Feature | Source (evidence) | Current behavior (verified) | Inputs | Outputs | Dependencies | Proposed Gradex screen | Classification |
|---|---|---|---|---|---|---|---|
| Home dashboard / overall GWA | `app/(tabs)/index.tsx`, `calculateGWA` | Shows overall GWA, subjects graded/pending counts, recent subjects list, add-subject CTA, empty state. | Subjects from store | GWA, counts, subject cards | grade engine/store | Home | Essential |
| Bottom tab navigation | `app/(tabs)/_layout.tsx` | 4 tabs: Home, Subjects, Progress, Profile(Settings). Floating pill style. | Route state | Navigation | expo-router | Global nav | Essential |
| Subjects list | `app/(tabs)/subjects.tsx` | Lists subjects with units, % complete, current grade; tap to detail; add button; empty state. | Subjects | List/cards | store, predictSubject | Subjects | Essential |
| Subject detail | `app/subject/[id].tsx` (route present) | Subject-level view (route exists; detail behavior inferred from engine/store/routes: components, scores, prediction). | Subject id | Subject details | store, engine | Subject Details | Essential |
| Create subject | `app/subject/new.tsx` | Creates subject with name, units, components/weights. | Name, units, components | New subject | validation/store | Add/Edit Subject | Essential |
| Edit subject | `app/subject/[id]/edit.tsx` | Edits existing subject. | Subject fields | Updated subject | validation/store | Add/Edit Subject | Essential |
| Delete subject | store `deleteSubject` | Removes subject by id. | Subject id | Removed subject | store | Subject Details / confirm dialog | Essential |
| Component-weight model | `types`, `validation`, `constants` | Components have name/weight/scores/dropLowest; weights must total 100; at least 1 component. | Components | Valid subject | validation | Add/Edit Subject | Essential |
| Score entries | `types`, `gradeEngine` | Score has label, score (nullable), maxScore>0, optional date. Null = not recorded (distinct from 0). | Score fields | Component percent | engine | Subject Details / Add Score | Essential |
| Drop lowest scores | `gradeEngine.componentPercent` | Optional `dropLowest` (non-negative int); keeps at least 1 score; drops by normalized ratio. | dropLowest, scores | Adjusted percent | engine | Component config / Add Score context | Supporting |
| Grade calculation (current) | `gradeEngine.predictSubject` | Current = weighted average of completed components (earned/possible total points per component). | Components/scores | current % | engine | Home/Subjects/Details | Essential |
| Prediction (pessimistic/realistic/optimistic) | `gradeEngine.predictSubject` | Pessimistic = completed weighted / total weight (remaining=0); realistic=current; optimistic=remaining as 100%. Also progress/remaining. | Subject | prediction object | engine | Subject Details/Progress | Essential |
| Needed score to reach target | `gradeEngine.scoreNeeded` | Computes needed avg % across remaining weight; flags secured/impossible; invalid target handled. | Subject, target | needed/secured/impossible | engine | Subject Details/Simulator | Supporting |
| GWA calculation | `gradeEngine.calculateGWA` | Unit-weighted average of current prediction across eligible subjects; excludes `excludeFromGWA`, invalid units, no-prediction subjects. | Subjects | GWA or null | engine | Home/Progress | Essential |
| Subject exclusion from GWA | `types.excludeFromGWA`, engine | Subjects can be excluded from GWA. | Boolean | GWA eligibility | engine | Add/Edit Subject | Supporting |
| What-If Simulator (v1 included) | `app/subject/[id]/simulator.tsx`, engine | Route exists for simulation; engine supports prediction/needed score. (UI behavior needs Phase 2 confirmation.) | Hypothetical scores/target | Forecast | engine | Subject Details / Dedicated What-If Simulator screen | Essential (confirmed v1 scope; UI sample data in Phase 2, calculations later) |
| Analytics/progress | `app/(tabs)/analytics.tsx`, `analyticsEngine` | Shows GWA, subject average chart, completion, needs-attention (lowest current), summary counts. | Subjects | Analytics summary | analytics engine | Progress | Essential |
| Analytics summary model | `analyticsEngine` | Computes gwa, totals, graded/ungraded, units, eligible count, avg progress, no-recorded/incomplete/unusable lists, sorted performance. | Subjects | AnalyticsSummary | engine | Progress | Supporting |
| Settings/profile | `app/(tabs)/settings.tsx` | Grading scale selection (percentage/philippine), passing mark, target grade, save; backup create/share; restore pick/validate/confirm; app info. | Settings/backup file | Updated settings/backup | store/backup | Profile | Essential |
| Grading scale setting | `types`, `constants`, settings UI | Supports `percentage` and `philippine`; Philippine transmutation noted as not implemented in legacy UI. | scale | Stored setting | store | Profile (and future display) | Supporting (confirmed: store-only in v1; no transmutation; architecture open) |
| Passing mark / target grade | settings/store/validation | Numeric 0-100; defaults 75/85. | Numbers | Stored settings | validation | Profile | Supporting |
| Templates list/create/edit (v1 included) | `app/templates/*` | Template CRUD routes exist; templates store name + components (name/weight/dropLowest) with no scores. | Template fields | Reusable templates | store/validation | Profile / Templates (view/manage) | Essential (confirmed v1 scope) |
| Backup export | `backupService`, settings UI | Creates JSON backup (app, version, createdAt, data subjects/settings/templates), writes/shares file. | Current data | Backup file | backup service | Profile | Essential (local-safety) |
| Backup restore | settings UI, `parseBackupJson`/`validateBackup`/`replaceAll` | Pick file, parse/validate, preview counts, confirm replace-all. | Backup file | Restored data | backup/store | Profile | Essential (local-safety) |
| Validation | `utils/validation.ts` | Validates scores/components/subjects/settings/templates; blocks invalid saves; weight total must equal 100. | Domain objects | ValidationResult | constants | All forms | Essential |
| Local persistence (legacy) | `useGradeStore` (AsyncStorage) | Legacy persists subjects/settings/templates locally. | Store state | Persisted data | AsyncStorage | N/A (Gradex will use IndexedDB) | Essential (behavioral requirement) |

## Features explicitly not verified / unclear
- **Subject detail screen exact layout/fields** (`app/subject/[id].tsx` not fully read in this pass): route and data model verified; exact UI composition needs confirmation during Phase 2 design mapping. Marked as *requires screen-level confirmation*.
- **Score add/edit UI**: data model supports scores; exact add/edit interaction in legacy UI not fully inspected. Gradex must support add/edit/delete score with validation.
- **Simulator UI specifics**: route exists; engine supports needed score/prediction. UX to be designed as a dedicated planning screen (v1 included; sample-data UI in Phase 2, calculations later).
- **Philippine grade transmutation**: setting exists but legacy settings note says "not implemented in this version". **Confirmed decision:** store-only in v1; no transmutation; keep architecture open for future support.
- **Charts library/visuals**: legacy uses simple custom bars; Gradex may use accessible custom SVG/chart components.

## Out of scope (Phase 1 / unless approved)
- Cloud sync, accounts, multi-user collaboration.
- Real backend.
- AI features.
- Import from external school systems.
- Unverified grade-transmutation rules.

## Assumptions
- Gradex v1 targets the same core academic tracking model (subjects, weighted components, scores, GWA, progress, templates, backup/restore).
- "Profile" is the confirmed 4th destination (local preferences, grading settings, backup access, app info; no account/cloud functionality).
- Desktop uses a clean side navigation layout; mobile uses floating bottom navigation per reference.
- Legacy calculation rules are preserved unless user approves changes.