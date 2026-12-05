# Stage 2A — Grading Engine Rule Confirmation (Decision Report)

> Status: **Decision-confirmation only. No grading engine implemented. No code/schema/UI/sample-data changes made.**

## 1) Workspace and implementation verification
- Working directory verified: `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`
- Git: no repository (`NO_GIT_REPO`).
- Read/inspected: `AGENTS.md`, Phase 1/2 approval records, all `docs/architecture/*` (including `GRADING_ENGINE_SPECIFICATION.md`, `DATA_MODEL.md`, `PHASE_3_ROADMAP.md`, `PHASE_3_APPROVAL_RECORD.md`, `STAGE_1_IMPLEMENTATION_REPORT.md`), Stage 1 code (`src/types/index.ts`, `src/db/schema.ts`, `src/db/client.ts`, `src/repositories/*`), `src/data/sampleData.ts`, grading-related UI (`src/pages/Subjects.tsx`, `src/pages/SubjectDetails.tsx`, `src/pages/Simulator.tsx`, `src/lib/utils.ts`).
- Current status: Stage 1 foundation implemented and passing (`npm test` pass 12/12, typecheck/build pass per Stage 1 report). UI still uses sample/local state only; no DB wiring.

## 2) Existing grading rules already confirmed by architecture/implementation
These are already approved/defined and should not be re-decided in Stage 2A:

- **Null vs zero (confirmed):** `score: null` = not recorded/missing; `0` = recorded zero. Never convert null to zero. (types, data model, UI, tests)
- **Score validity (confirmed):** recorded numeric score must satisfy `0 <= score <= maxScore`; `maxScore > 0`; null scores excluded from earned/possible totals. (spec/data model/UI add-score validation)
- **Component percent (confirmed):** only recorded valid scores; no valid recorded scores => `null`; default `sum(earned)/sum(maxScore)*100`; zero is included. (spec)
- **Drop-lowest base rule (confirmed):** when `dropLowest > 0`, drop lowest by normalized ratio `score/maxScore`; keep at least 1 score; then compute on retained. (spec)
- **Prediction formulas (confirmed):** `current = weightedDone/weightDone`; `pessimistic = weightedDone/W_total`; `realistic = current`; `optimistic = (weightedDone + 100*remaining)/W_total`; `progress = weightDone/W_total`; `remaining = max(W_total-weightDone,0)`; no prediction when `weightDone <= 0`. (spec)
- **Required score (confirmed):** `needed = (T*W_total - weightedDone)/remaining`; no remaining => secured/impossible based on final; secured/impossible epsilon handling. (spec)
- **GWA (confirmed):** unit-weighted over eligible subjects only; exclude `excludeFromGWA===true`, invalid units (`units > 0` required), and subjects with no valid current grade; null when none eligible. (spec)
- **Philippine scale (confirmed):** store-only in v1; no transmutation. (approval record)
- **What-If isolation (confirmed):** hypothetical values must not mutate real subject/score records. (approval/data model)
- **Derived values not stored (confirmed):** grades/predictions computed by engine, not persisted as source of truth. (data model/Stage 1 report)
- **Local-only/no cloud/auth (confirmed).**
- **Current UI observation (evidence):** `Subjects.tsx` currently allows saving a subject when component weight total != 100 (shows warning: "Weight total is not 100% — illustrative validation shown"). It also validates name/units/component name presence, but does not block save on total. Score UI blocks invalid score/maxScore entries.

## 3) Required decisions

### Decision 1 — Component weights not totaling 100%
**Context:** Data model/spec state weights should total 100. Current sample UI warns but still allows save (temporary local state). Real engine needs deterministic behavior.

| Option | What it means | Consequences |
|---|---|---|
| **A. Block saving until total equals exactly 100%** | Subject/component configuration cannot be persisted unless total is exactly 100% (with small float tolerance for comparison). | **Pros:** prevents invalid data entering DB; calculations always have a valid denominator; simplest engine behavior; matches "weights must total 100" rule. **Cons:** students configuring mid-setup cannot save partial drafts; UI must provide clear guidance; can feel strict when user is still building components. |
| **B. Allow saving incomplete weights but prevent grade calculations until total reaches 100%** | Persist draft config, but engine returns "incomplete/invalid weights" (no grade) until total is 100%. | **Pros:** flexible drafting; no data loss while configuring. **Cons:** more states to handle everywhere (saved but ungradeable); users may be confused why saved subject has no grade; risk of silent partial-state bugs; needs clear UI copy/status in many screens. |
| **C. Normalize weights automatically during calculations** | If total is 50 or 120, scale weights proportionally for calculation. | **Pros:** always produces a number. **Cons:** **dangerous/misleading** — grades change based on hidden math; students may think syllabus weights are being used when they are not; hard to explain; can mask input errors; conflicts with explicit syllabus weights and with "total should be 100%" UI. |

**Recommendation: A (block saving until total equals 100%, with epsilon tolerance).**
- Why: matches approved spec/data model, keeps persisted data valid, avoids misleading grades, and makes engine deterministic. It is the safest option before UI-to-DB wiring.
- Student-configuring impact: handle in UI by showing live total + remaining ("Needs 10% more") and disabling final save until valid; this is a UX constraint, not data corruption. (UI wiring is Stage 3; decision here is the rule.)
- Implementation note for later: use tolerance `abs(total-100) <= 0.01` (or 1e-6 internally) and also reject total <= 0 / negative weights.

### Decision 2 — Tied lowest scores (drop-lowest)
**Context:** Spec defines ratio-based lowest and "stable deterministic sort (by ratio then original index)..." but does not choose tie policy. Current UI/data has only `dropLowest: 1`.

| Option | What it means | Consequences |
|---|---|---|
| **A. Drop only one lowest score. If tied, drop the earliest recorded score.** | One score dropped. Among exact-ratio ties, earliest record is removed. | Deterministic. But "earliest" penalizes older improvement and may feel arbitrary; users may not remember order. |
| **B. Drop only one lowest score. If tied, drop the latest recorded score.** | One score dropped. Among exact-ratio ties, latest record is removed. | Deterministic. Also arbitrary in a different direction; can discard recent evidence. |
| **C. Drop all scores tied for the lowest value.** | Every score whose ratio equals the minimum ratio is dropped (subject to keep-at-least-one). | Can be generous in surprising ways; changes grade more than "drop one" implies. If all are tied, keep-one rule conflicts unless clarified. Harder to explain. |
| **D. Allow user to specify how many scores to drop, with deterministic tie handling.** | User sets `dropLowest = N`; drop N lowest by ratio; ties broken deterministically. | Most flexible and matches real syllabus patterns ("drop lowest quiz", "drop 2 lowest"). Predictable when tie rule is fixed. Slightly more UI complexity (already has numeric input). |

**Recommendation: D, with tie-break = keep original entry order stable and drop the earliest matching tied-lowest entries first (deterministic), while preserving the existing "keep at least 1 score" guard.**
- Why: the data model/UI already expose `dropLowest` as a number, so supporting N is natural and avoids a hidden cap. It fits common class policies.
- Tie rule detail (recommended): sort recorded valid scores by `ratio asc`, then `originalIndex asc` (stable). Drop the first `min(dropLowest, count-1)` items from that sorted list. This means when ratios tie, the earlier-entered tied score is dropped first — deterministic and easy to test.
- Why not C: "drop all tied" changes meaning of N and can surprise users.
- Why not A/B alone: too limited given existing numeric `dropLowest` field.
- User-facing explanation (later UI copy): "Drops your N lowest-scoring items (by percentage). If scores tie, the earlier one is dropped first."

### Decision 3 — Calculation precision and display rounding
**Context:** Spec says compute full precision and format to 2 decimals in UI. Need explicit policy for thresholds and all displayed values.

| Option | Display precision | Consequences |
|---|---:|---|
| **A. Integers (0 decimals)** | 87% | Simple but too coarse; threshold/needed-score errors. |
| **B. 1 decimal place** | 87.0% | Cleaner, still can hide small threshold differences. |
| **C. 2 decimal places** | 87.00% | Matches common grade reports and existing UI/sample (`87.00`, `93.25`). Good balance. |
| **D. 3+ decimals** | 87.000% | Precise but noisy for students. |

**Recommendation: C (2 decimals for displayed grade-like values), with full-precision internal math.**
- Why: matches current UI/sample data, readable, and stable for QA tests.
- Policy (recommended):
  - **Internal calculations:** use full JS number precision; never round intermediate component/subject/GWA steps. Only compare with epsilon where needed (e.g. `1e-9`).
  - **Displayed subject current/prediction/required/GWA/percent values:** 2 decimal places (`toFixed(2)` or equivalent formatter) in UI.
  - **Progress/remaining weight:** display as whole percent when integer; otherwise 2 decimals (or 1 decimal) — recommend **whole percent** for progress bars and 2 decimals only where needed. (Current UI uses whole numbers.)
  - **Score entries:** show raw entered values (e.g. `18/20`, `0/100`), not rounded decimals.
  - **Passing/target comparisons:** compare using internal precision (or epsilon), not rounded display strings. A displayed `75.00` must correspond to an actual >= 75.00 rule.
  - **Impossible/secured thresholds:** use epsilon (`needed <= 0 + eps`, `needed > 100 + eps`) to avoid floating-point edge glitches.

## 4) Additional unresolved rules (genuinely material)
Only items that can change results/behavior:

1. **Weight total comparison tolerance (material):** spec mentions 1e-6 tolerance; decision A needs confirmation of tolerance for save/validation (recommend accept `99.999`? No — better require effectively exact 100 with epsilon tolerance like `Math.abs(total-100) <= 0.01` for UI input friendliness, or strict 1e-6 for normalized numeric inputs; must pick one). *Recommendation:* use `<= 0.01` for user-entered totals (handles float entry) but display exact 100% intent; reject 99.9/100.1.
2. **Negative/decimal/NaN `dropLowest` input (material):** model says integer >= 0. UI currently allows numeric input. *Recommendation:* on save/engine input, treat invalid as validation error; coerce only if clearly integer-like? Better reject non-integer/negative.
3. **Weight values outside 0-100 or negative/NaN (material):** needs explicit validation (spec states 0-100). *Recommendation:* reject; require each weight >= 0 and <= 100 and total = 100.
4. **Zero-weight component (minor but material):** mathematically harmless if total still 100, but confusing. *Recommendation:* allow only if total is 100 and weight is >= 0; prefer UI to discourage 0 but engine can treat as valid contributor with no effect.
5. **`maxScore <= 0` or non-finite (material):** spec says invalid; UI blocks maxScore <= 0. *Recommendation:* reject save/engine input as invalid.
6. **`score > maxScore` or negative (material):** UI blocks; engine should also reject/flag invalid records (defense in depth).
7. **All recorded scores dropped by rule edge case (already mostly resolved):** spec says keep at least 1; this prevents empty-after-drop. Confirm keep-one applies after tie handling (recommended yes).
8. **Component with `weightDone` but percent invalid (material):** if a component has recorded scores but invalid data (e.g., maxScore 0), spec says "exclude invalid entries and surface validation error before save" — this means **block save/mark invalid**, not silently exclude. Needs confirmation.
9. **Rounding for GWA display vs calculation (material):** confirm 2-decimal display, full-precision internal; no intermediate rounding.

Not unresolved/product-scope (no decision needed now): academic term/period, Philippine transmutation, cloud/auth, template application overwrite semantics beyond existing roadmap note.

## 5) Recommended choices (summary)
- **Decision 1 (weights != 100):** **A — Block save until total equals exactly 100%** (with small tolerance). Do not normalize; do not persist ungradeable drafts as valid gradable subjects.
- **Decision 2 (tied lowest / drop-lowest):** **D — Support `dropLowest = N` (user-specified count), deterministic tie handling**. Drop lowest N by ratio (`score/maxScore`) using stable sort by `ratio asc, originalIndex asc`; keep at least 1 score. Ties => earlier entered dropped first.
- **Decision 3 (precision):** **C — 2 decimals for displayed grade values**, full-precision internal math, epsilon comparisons for thresholds; raw score entries shown as entered; progress shown as whole percent where currently used.

## 6) Why these recommendations are appropriate
- They preserve the verified legacy/spec direction (null-vs-zero, ratio-based drop-lowest, remaining-weight prediction model) while removing ambiguity.
- They avoid misleading grades (no normalization, no hidden rounding decisions).
- They are testable with deterministic expected values.
- They fit existing UI/data model (`dropLowest` numeric, 2-decimal displays, missing-vs-zero UX).
- They minimize migration risk before Stage 3 DB wiring.

## 7) Exact questions requiring user confirmation
Please confirm explicitly (reply with choices or "approve recommendations"):

1. **Decision 1 (weights not totaling 100%):** Do you approve **A — block saving until total equals exactly 100%** (epsilon tolerance for float input)? If not, choose A/B/C.
2. **Decision 2 (tied lowest scores / drop-lowest):** Do you approve **D — user-specified drop count `N`, drop N lowest by ratio, ties broken deterministically by original order (earlier tied entry dropped first), always keep at least 1 score**? If not, choose A/B/C/D and specify tie rule.
3. **Decision 3 (precision/rounding):** Do you approve **2-decimal display for grades/predictions/GWA/required scores**, full-precision internal calculations, epsilon threshold comparisons, raw score values displayed as entered, and progress as whole percent? If not, specify preferred display precision.
4. **Additional rules (please confirm):** (a) weight total tolerance `abs(total-100) <= 0.01` accepted as valid? (b) invalid `dropLowest` (negative/non-integer/NaN) = validation error? (c) invalid score/maxScore/weight values = validation error (block save), not silent exclusion? (d) zero-weight component allowed only when total still equals 100?

**I will stop here. No Stage 2 grading-engine implementation will begin until you explicitly confirm these decisions.**