# Stage 2B — Grading Engine Implementation Report

## Status
- **Stage:** 2B (Grading Engine Implementation and Automated Tests)
- **Implementation:** COMPLETE (engine + tests + docs). **No UI integration. No DB/repo changes.**

## Workspace verification
- Working directory: `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`
- Git: no repository (`NO_GIT_REPO`).
- Read before changes: `AGENTS.md`, Phase 1/2 approval records, all `docs/architecture/*`, `STAGE_1_IMPLEMENTATION_REPORT.md`, `STAGE_2A_GRADING_DECISIONS.md`, `src/types/index.ts`, `src/db/*`, `src/repositories/*`, sample data, grading-related pages, `package.json`, TS config.
- Initial state: Stage 1 foundation present (`src/db`, `src/repositories`, DB tests), no grading engine.

## Implemented modules (`src/lib/grading/`)
- `types.ts` — result/validation types and constants (`WEIGHT_TOLERANCE=0.01`, `EPSILON=1e-9`).
- `validation.ts` — input validation (scores, maxScore, weights, drop counts, targets, units, weight totals).
- `dropLowest.ts` — deterministic drop-lowest selection (pure, no mutation).
- `component.ts` — component percent calculation (earned/possible, drop-lowest applied).
- `subject.ts` — subject prediction and required-score calculation.
- `gwa.ts` — GWA calculation (from precomputed grades or full subjects).
- `whatif.ts` — pure hypothetical override helpers (copy-only, no mutation/persistence).
- `format.ts` — display formatting helpers (2dp grades, whole progress/weight, raw score preservation).
- `index.ts` — public exports.
- Tests: `grading.test.ts`, `grading.more.test.ts`.

## Public function signatures (main)
- `validateWeightTotal(weights: number[]): WeightValidation`
- `validateScoreEntry(score: Score, context?: string): ValidationIssue[]`
- `validateDropCount(value: unknown, field?: string): ValidationIssue[]`
- `validateComponent(component: GradeComponent, index?: number): ValidationIssue[]`
- `validateSubjectComponents(components: GradeComponent[]): ValidationResult`
- `validateUnits(units: unknown): ValidationIssue[]`
- `validateTarget(target: unknown): ValidationIssue[]`
- `applyDropLowest(scores: Score[], dropLowest: number | undefined): DropLowestResult`
- `calculateComponentPercent(component: GradeComponent): CalcResult<ComponentPercentResult>`
- `calculateSubjectPrediction(components: GradeComponent[]): CalcResult<SubjectPrediction>`
- `calculateRequiredScore(components: GradeComponent[], target: number): RequiredScoreResult`
- `calculateGwa(subjects: GwaSubjectInput[]): GwaResult`
- `calculateGwaFromSubjects(subjects: SubjectForGwa[]): GwaResult`
- `applyHypotheticalScores(components: GradeComponent[], overrides: Record<string, number|null>): GradeComponent[]`
- `addHypotheticalScore(components: GradeComponent[], componentId: string, score: Score): GradeComponent[]`
- `formatGrade/formatPercentWhole/formatWeight/formatRawScore/formatScoreFraction`

## Confirmed rules implemented
- Decision 1 (A): block/invalid when total weights != 100%. Tolerance `abs(total-100) <= 0.01 + EPSILON` (float-safe). No normalization. Zero-weight components allowed if total valid. Validation reports total/missing/excessive.
- Decision 2 (D): configurable `dropLowest = N`. Compare by normalized ratio `score/maxScore`; sort ratio asc, originalIndex asc; ties => earlier entered dropped first. Effective drops = `min(N, recordedCount-1)` (always keep >=1). Null scores not droppable; zero is droppable. Invalid drop count (negative/non-integer/NaN/Infinity/invalid type) rejected. Source arrays not mutated.
- Decision 3 (C): full-precision internal math; no intermediate rounding. Epsilon `1e-9` for threshold comparisons. Display helpers: grades/predictions/required/GWA 2dp; progress/weights whole-percent style; raw scores preserved.
- Additional rules: invalid scores/maxScore/weights/drop counts/units/targets rejected with structured issues (not silently excluded). `score:null` missing, `0` recorded zero. `maxScore` must be finite > 0; recorded score finite, >=0, <=maxScore.

## Validation/error model
- `ValidationIssue { code, message, field? }`
- Codes: `INVALID_SCORE`, `INVALID_MAX_SCORE`, `INVALID_COMPONENT_WEIGHT`, `INVALID_TOTAL_WEIGHT`, `INVALID_DROP_COUNT`, `INVALID_UNITS`, `INVALID_TARGET`, `MISSING_REQUIRED_INPUT`, `INSUFFICIENT_GRADING_DATA`, `IMPOSSIBLE_TARGET`, `UNAVAILABLE_CALCULATION`.
- Calculation functions return `CalcResult<T>` / structured result objects; no throws for user-data validation; no NaN/Infinity results.

## Formulas (as implemented)
- Component percent: recorded valid scores only (null excluded). After drop-lowest: `percent = (sum(earnedRetained)/sum(maxScoreRetained))*100`; null when no recorded retained scores.
- Subject: `weightedDone = Σ(percent_i * weight_i)` over components with percent; `weightDone = Σ(weight_i)`; `remainingWeight = max(totalWeight-weightDone,0)`. If `weightDone <= 0` => predictions null, progress 0. Else `current = weightedDone/weightDone`; `pessimistic = weightedDone/totalWeight`; `realistic = current`; `optimistic = (weightedDone + 100*remainingWeight)/totalWeight`; `progress = (weightDone/totalWeight)*100`.
- Required score: `needed = (target*totalWeight - weightedDone)/remainingWeight` when remaining exists; `secured = needed <= EPSILON`; `impossible = needed > 100 + EPSILON`. No remaining work => `secured = final >= target-EPSILON`, `needed=null`.
- GWA: include subjects not excluded, valid units>0, finite current grade; `GWA = Σ(current*units)/Σ(units)`; null when no eligible subjects.

## What-If support
- Pure primitives only (`calculateSubjectPrediction/calculateRequiredScore` accept any component arrays; `applyHypotheticalScores`/`addHypotheticalScore` return copies).
- No mutation of source records; no IndexedDB writes; deterministic.
- Simulator UI integration remains Stage 4 (not implemented).

## Automated tests
- Total: **78 tests passed** (3 files): existing 12 DB tests + 66 new grading tests.
- Coverage includes: weight tolerance/invalid cases, score validation, drop-lowest (count/ties/ratios/missing/zero/keep-one/clamp/invalid/mutation), component percent, subject prediction, required score, GWA, what-if isolation, formatting/precision.

## Verification
- `npm test`: PASS (3 files, 78 tests).
- `npm run typecheck`: PASS.
- `npm run build`: PASS.

## UI/DB preservation
- No UI pages/components/routes changed.
- No DB schema/repositories changed.
- No sample data changed.
- Engine not wired into UI.

## Known limitations / unresolved
- No UI integration (Stage 3/4). Current Subjects page still allows saving invalid weight totals in sample-local state; Stage 3 must enforce Decision 1.
- Engine validates/calculates but does not persist. Backup/PWA not implemented.
- `progress` is returned as percent (0-100) for UI compatibility; ratio derivable as `progress/100`.
- No Philippine grade transmutation.
- What-If UI flow/scenario state not implemented; only pure calculation primitives provided.
- No additional unresolved grading-rule ambiguities identified beyond Stage 2A confirmations.
