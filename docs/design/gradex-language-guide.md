# Gradex Language Guide (Student-Friendly UI Copy)

## Purpose
This guide keeps Gradex wording clear, consistent, and student-friendly without changing grading meaning, data rules, or product behavior.

## Tone
- Friendly, calm, and respectful.
- Simple everyday English; short sentences.
- Helpful academic tool (not corporate, not childish, not developer-facing).
- Explain what happened and what to do next.

## Core rules
1. Use familiar words first; keep official academic terms when they matter.
2. Explain technical terms briefly the first time or where space allows.
3. Button labels should say what will happen.
4. Avoid vague labels ("Manage", "Process", "Configure", "Execute").
5. Avoid repeating the same explanation in many places.
6. Keep warnings clear and safety-critical.
7. Do not invent grading rules, policies, or conversions.
8. Do not rename internal fields/APIs/types for copy reasons.

## Preferred terminology (UI)

| Concept | Preferred UI wording | Notes |
|---|---|---|
| GWA | **GWA (General Weighted Average)** on first mention in a view; then GWA | Keep "GWA"; explain as overall average across subjects included in GWA. |
| Class Standing | **Class Standing** | Keep term. Helper: "grades from class activities/quizzes/tasks" when helpful. |
| Major Exam | **Major Exam** | Keep term. Helper: "your major exam score" when helpful. |
| Grading period | **Prelim / Midterm / Final** (or "grading period") | Use period names where relevant. |
| Component | **Graded item** / **activity** in plain copy; keep "component" only where needed for legacy UI compatibility | Prefer student-facing wording in new/edited copy. |
| Weight | **Grade weight** / "how much this counts" | Keep `%`/numeric meaning unchanged. |
| Drop Lowest | **Ignore lowest score** | Explain only when shown. |
| Exclude from GWA | **Don't include in GWA** | Keep meaning unchanged. |
| Required score | **Score you need** | Simulator/planning context. |
| Target grade | **Grade you're aiming for** | Keep numeric input meaning. |
| Simulator | **What-If Simulator** (name) + "try different scores" | Must state saved grades won't change. |
| Template | **Template** / "saved subject setup" | Explain as reusable setup. |
| Backup | **Backup file** / "saved copy of your data" | JSON backup for restore. |
| Restore | **Restore backup** / "bring back saved data" | Must warn replacement is confirmed action. |
| Missing score | **Not recorded yet (missing)** | Never treat as zero. |
| Recorded zero | **0 (recorded score)** | Must remain distinct from missing. |

## Button label conventions
- Use specific actions: **Add subject**, **Add score**, **Add category**, **Edit details**, **Edit weight**, **Remove category**, **Delete subject**, **Save changes**, **Save score**.
- Use "Use template" when applying a template (if/when that action is labeled).
- Reset actions should say what resets: **Reset to saved scores**.
- Keep labels short; avoid sentence-length buttons.

## Empty states
Format: what is missing + what to do next.
- "No subjects yet. Add your first subject to start tracking grades."
- "No scores yet. Add a score to see your progress."
- "No recent activity yet. Add or update scores to see them here."

## Errors and confirmations
- Error: what went wrong + what to fix.
- Destructive confirm: name the item and say it will be removed from this device.
- Restore confirm: clearly say current local data will be replaced by the backup after confirmation.
- Do not expose internal stack traces/implementation details.

## Safety-critical wording (must remain clear)
- Missing score is **not** the same as a recorded zero.
- What-If Simulator changes are temporary; saved grades do not
  change.
- Restore replaces current local subjects/templates/settings on this device only after confirmation.
- Philippine scale preference is stored only; no automatic grade transmutation.
- Legacy migration copies selected data; original legacy records remain preserved (as implemented).

## Consistency notes
- Use "subject" for course/subject records.
- Use "score" for recorded assessment results.
- Use "grade" for calculated result/percentage.
- Use "saved on this device" when reinforcing local-only storage.
- Do not mix "GPA/GWA/transmutation" claims beyond what the app actually does.
