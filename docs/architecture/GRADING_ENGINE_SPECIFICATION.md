# Grading Engine Specification — Gradex

> Original: Phase 3A planning spec (kept below).  
> Updated: Stage 2A decisions confirmed by user; Stage 2B engine implemented (see `STAGE_2A_GRADING_DECISIONS.md`, `STAGE_2B_GRADING_ENGINE_REPORT.md`). Future UI/DB integration remains out of scope until authorized.

## Confirmed decisions (Stage 2A, user-approved)
1. **Weights:** block/invalid when component weight total != 100%. No auto-normalization. Tolerance: `abs(total-100) <= 0.01` percentage points (implementation uses float-safe `<= 0.01 + EPSILON`). Zero-weight component allowed only if total remains valid.
2. **Drop-lowest:** configurable `N`. Drop N lowest by normalized ratio (`score/maxScore`), stable sort by `ratio asc, originalIndex asc` (ties: earlier entered dropped first). Effective drop = `min(N, recordedCount-1)`; always keep >=1. Null excluded from drop candidates; zero eligible.
3. **Precision:** full JS precision internally; no intermediate rounding. Epsilon `1e-9` for threshold comparisons. Display: grades/predictions/required/GWA 2 decimals; progress/weights whole-percent presentation where applicable; raw score entries preserved.
4. **Validation:** invalid score/maxScore/weight/drop count/units/target = validation error (not silent exclusion). `dropLowest` must be integer >=0. `maxScore > 0`; recorded score finite and `0 <= score <= maxScore`; `score:null` means missing.

## Stage 2B implementation notes
- Implemented in `src/lib/grading/*` as pure functions (no React/DB/UI). 78 automated tests passing.
- Progress returned as percent `0-100` (UI-compatible); `weightDone/totalWeight` ratio is equivalent.
- What-If supported as pure copy-based primitives only; no simulator UI/persistence.

---

## Original Phase 3A proposal (historical)

## Goals
- Pure, deterministic, side-effect-free functions.
- Preserve null-vs-zero semantics.
- Match verified legacy rules unless user approves change.

## Inputs / validation
- `maxScore > 0`.
- Recorded score numeric: `0 <= score <= maxScore`.
- `score === null` means unrecorded/missing (excluded from earned/possible totals).
- Component `weight` numeric 0-100.
- Subject component weights total 100 (tolerance 1e-6 for float compare).
- `dropLowest` integer >= 0.
- `units > 0` for GWA eligibility.
- Percentages/marks in 0-100 for settings/targets.

Invalid data: return null/validation error result (never NaN/Infinity).

## Component percent (verified rule)
- Use only recorded valid score entries.
- If no valid recorded scores: `null`.
- Default: `percent = (sum(earned) / sum(maxScore)) * 100`.
- If `dropLowest > 0`: drop lowest by normalized ratio `score/maxScore`; keep at least 1 score; then compute earned/possible on retained.
- A score of 0 is included.

## Subject prediction (verified rule)
Let `W_total` = sum of component weights (must be valid >0). For each component with valid percent `p_i` and weight `w_i`:
- `weightedDone = Σ(p_i * w_i)` over components with recorded percent.
- `weightDone = Σ(w_i)` over components with recorded percent.
- `remaining = max(W_total - weightDone, 0)`.

If `weightDone <= 0`: no prediction (`null`).

Results:
- `current = weightedDone / weightDone` (performance over completed weight)
- `pessimistic = weightedDone / W_total` (remaining counts as 0)
- `realistic = current`
- `optimistic = (weightedDone + 100 * remaining) / W_total`
- `progress = weightDone / W_total`
- `remaining` as above

## Required score (verified rule)
Given target `T` (0-100):
- If invalid target/subject data: no result.
- If no remaining weight: `secured = final >= T` (within epsilon), `needed = null`.
- Else `needed = (T * W_total - weightedDone) / remaining`.
  - `secured = needed <= epsilon`
  - `impossible = needed > 100 + epsilon`

## GWA (verified rule)
- Include subjects where not excluded (`excludeFromGWA !== true`), units valid >0, and prediction/current exists.
- `GWA = Σ(current_i * units_i) / Σ(units_i)`.
- If no eligible subjects: `null`.

## Drop-lowest edge cases
- `dropLowest >= recordedCount` => keep 1 (highest/remaining by sort rule).
- Ties: stable deterministic sort (by ratio then original index) to avoid surprises.
- Drop only among recorded valid scores.

## Ambiguities / decisions needed
1. **Weight total enforcement:** block save when !=100 (recommended, matches legacy) vs allow draft. Recommended: block save.
2. **Missing component scores in prediction:** treat components with no recorded scores as "remaining" (verified behavior) — confirmed.
3. **Philippine transmutation:** store-only in v1; no conversion formula.
4. **Rounding:** compute with full precision; format to 2 decimals in UI.
5. **Component with recorded scores but invalid maxScore:** exclude invalid entries and surface validation error before save.

## Test cases (minimum)
- null score excluded, zero included
- dropLowest keeps one; dropLowest larger than count
- weights not totaling 100
- no recorded scores => null
- target already secured / impossible / exact boundary
- GWA excludes excluded subjects and ungraded subjects
- floating point totals (99.9999/100.0001 tolerance)