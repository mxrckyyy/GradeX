# Screen Specifications — Gradex (Phase 1)

> Spec only. No UI implementation. All screens use tokens/rules from `UI_UX.md` and `DESIGN_SYSTEM.md`.

## Global rules (all screens)
- Header area: page eyebrow/label optional, clear page title, optional action.
- Content max width 1120px desktop; 16px side padding mobile.
- Primary nav visible on primary screens (Home/Subjects/Progress/Profile): floating bottom nav on mobile; clean side nav on desktop (responsive). Hidden or replaced by back header on focused flows as appropriate.
- States: loading skeleton, empty (context-specific), error/retry, success feedback.
- Accessibility: landmarks, one h1, labels, focus-visible, 44px targets, no color-only meaning.

---

## 1. Home / Grade Dashboard (reference screen — special attention)

**Purpose:** immediate academic overview.
**Entry:** app launch, Home nav.
**Layout:** header (eyebrow "Gradex", title "Academic overview", profile/avatar action optional) → hero GWA card → 3 stat cards row → "Subjects" section header + Add action → subject snapshot list/cards.

**Hero card (key element):**
- Purple gradient surface, large GWA number (44px), label "Overall GWA", caption ("X of Y subjects have recorded grades" / empty prompt).
- Subtle badge ("Live"/"Ready") optional.
- Compact, high-contrast white-on-gradient text.

**Stats:** Subjects / Graded / Pending (or equivalent verified metrics). Small surface cards.

**Subject snapshot:** up to 5–6 recent/priority subjects; card shows name, units, completion %, current grade, progress bar. "View all subjects" link when more.

**Actions:** Add subject (primary/secondary), open subject, open profile.
**Empty:** "No subjects yet" + explanation + "Add subject" CTA.
**Loading:** skeleton hero + skeleton cards.
**Responsive:** mobile single column; desktop can place hero/stats and subject list in 2-column grid.
**Accessibility:** GWA announced as text; progress bars have accessible labels/values.

## 2. Subjects (reference screen — special attention)

**Purpose:** browse and manage all subjects.
**Entry:** bottom nav, Home "View all".
**Layout:** header (count/units meta, title "Subjects", Add action) → subject list.

**Subject row/card:** name, units + completion %, grade badge, progress bar. Full card tappable.
**Actions:** Add subject, open subject.
**Empty:** no subjects (first use) with CTA; filtered no-results variant if search/filter added later.
**Loading:** skeleton list.
**Responsive:** stacked cards mobile; grid/table on desktop.
**Accessibility:** each card is a link/button with accessible name including subject and grade.

## 3. Subject Details (reference screen — special attention)

**Purpose:** understand and manage one subject's grades.
**Entry:** tap subject card.
**Layout:** back header + subject name/actions (Edit, Delete) → grade summary card (current grade, progress, remaining weight) → prediction/target block (pessimistic/realistic/optimistic or needed-for-target) → components list.

**Component section:** each component shows name, weight, computed % (or "No scores yet"), drop-lowest note if any, scores list.
**Score row:** label, score/max, date optional, edit action.
**Actions:** Add score (per component), Edit subject, Delete subject (confirm), open Simulator.
**Empty:** no scores in component ("No scores yet. Add your first score."); no components should not occur due to validation.
**Error:** invalid/missing subject → recovery message + back to Subjects.
**Responsive:** stacked sections mobile; details + components two-column desktop.
**Accessibility:** tables/lists semantic; delete confirm dialog; score values tabular.

## 4. Add Score (reference screen — special attention)

**Purpose:** record or edit a score entry.
**Entry:** "Add score" in Subject Details component; edit score action.
**Layout:** title (Add score / Edit score), context (subject/component name) → form fields: Label, Score, Max score, Date (optional) → Save/Cancel.

**Fields:**
- Label (text, required). Example "Quiz 1".
- Score (numeric, nullable/blank allowed for not-recorded? default required when saving a real score; allow clear). Must be >=0 and <= max.
- Max score (numeric, >0).
- Date (optional date).
**Actions:** Save score (primary), Cancel, Delete (edit mode only, confirm).
**Validation:** inline, on blur/submit; preserve input on error; specific messages.
**Responsive:** bottom sheet/modal on mobile (preferred) or full page; full page on desktop.
**Accessibility:** labels bound to inputs; errors announced; focus moves to first invalid field.

## 5. Progress / Analytics (reference screen — special attention)

**Purpose:** show academic standing and trends.
**Entry:** bottom nav.
**Layout:** title "Progress" + context label → average-by-subject chart card → GWA/goal card → "Needs attention" card → summary card.

**Chart:** bars/columns by subject with value labels. Handles no-graded state.
**GWA card:** gradient card with GWA value and completion/progress caption.
**Needs attention:** lowest-current graded subject with grade and progress; tap to open.
**Summary:** total subjects, with grades, total units, GWA-eligible count (as available).
**Empty:** no subjects / no grades yet.
**Responsive:** stacked mobile; dashboard grid desktop.
**Accessibility:** chart has text alternative/summary table; values not color-only.

---

## 6. Add/Edit Subject
**Purpose:** create or edit subject configuration.
**Layout:** form: Subject name, Units, Exclude from GWA toggle, Components editor.
**Components editor:** rows for component name, weight, drop-lowest (optional). Add/remove component. Running total weight shown (must equal 100). Optional "Apply template".
**Actions:** Save, Cancel. Delete on edit (confirm).
**Validation:** name required, units > 0, at least 1 component, weights numeric 0-100, total 100, dropLowest non-negative int.
**States:** inline errors; unsaved-changes guard when navigating away (future).

## 7. What-If Simulator (Dedicated Planning Screen — v1 included)
**Purpose:** forecast outcomes and plan required scores.
**Layout:** subject context, current/predicted values, inputs for hypothetical scores/target, result (needed score / secured / impossible). Dedicated screen (not just an inline section).
**Actions:** calculate/update, reset, back.
**States:** insufficient data message when no prediction possible.
**Phase 2 note:** build UI with realistic sample data only; actual calculations implemented in a later approved phase.

## 8. Profile
**Purpose:** preferences and local data management (local-only; no account/cloud).
**Layout:** grading scale selector, passing mark, target grade, save preferences; Data management (Create backup, Restore backup); App info.
**Restore flow:** pick file → validate → preview (filename, date, counts) → explicit confirm replace → success/error.
**Note:** Philippine scale stored but transmutation not implemented unless approved.

## 9. Templates / Add/Edit Template
**Purpose:** reuse grading component structures.
**Layout:** list of templates; editor with template name + component rows (name/weight/dropLowest), total 100.
**Actions:** create/edit/delete template, apply to new subject.

## 10. Confirmation dialogs
- Delete subject/score/template: specific name/count, consequence, destructive button.
- Restore backup: warns all local data will be replaced; requires preview first.
- Focus trap, Esc closes, Cancel default.

## Copy notes (microcopy)
- Empty: "No subjects yet. Add your first subject to start tracking grades."
- No results: "No subjects match \"...\"." 
- Save: "Save subject", "Save score", "Save preferences".
- Delete: "Delete subject", "Delete score".
- Restore: "Restore backup" (not "OK").