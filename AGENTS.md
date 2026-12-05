# AGENTS.md — Gradex

## Project identity

- The product is **Gradex** ("Grades. Progress. Simplified.").
- Gradex is a **new, independent academic grade-tracking Progressive Web App (PWA)**.
- Gradex is **not** TagnaGrado. TagnaGrado is a separate legacy Android application used only as a read-only feature/reference source during discovery.
- Gradex uses **React, TypeScript, and Vite** (planned; no app implementation in Phase 1).
- Gradex stores academic data **locally on the user's device** (planned IndexedDB). No mandatory accounts. No cloud database.
- Gradex supports **browser and installed PWA usage** on Android mobile, desktop, and tablet-sized screens from one shared codebase.

## Naming rules

- Always use **Gradex** for new application branding, docs, metadata, manifest, UI copy, and repository identity.
- Never use **TagnaGrado** as the application name for Gradex.
- The legacy TagnaGrado project is read-only reference material. Refer to it only when documenting verified legacy behavior/source.
- Never modify the original TagnaGrado project unless separately and explicitly authorized.

## Instruction hierarchy

For all relevant work, follow this order:

1. Root `AGENTS.md` (this file)
2. `docs/design/UI_UX.md` (design constitution)
3. Applicable official design skills in `.opencode/skills/`
4. Approved product and screen specifications in `docs/design/`

Primary visual reference location and usage rules: `docs/design/references/README.md` (consult before implementing or changing UI).

If an instruction conflicts with project separation or safety rules, the safety/separation rule wins.

## Mandatory skill activation

- For visual work (layout, typography, color, spacing, component composition, responsive visual hierarchy): read and apply `.opencode/skills/designing-frontend-interfaces/SKILL.md` and its referenced files.
- For user flows and interaction design (navigation, forms, validation, empty/loading/error states, confirmations, microcopy, mobile usability): read and apply `.opencode/skills/designing-user-experience/SKILL.md` and its referenced files.
- For accessibility (semantic HTML, WCAG 2.2 AA, keyboard, screen readers, labels, contrast, focus, touch targets, accessible charts/dialogs): read and apply `.opencode/skills/building-accessible-interfaces/SKILL.md`.
- For design audits/reviews: read and apply `.opencode/skills/reviewing-interface-quality/SKILL.md`.
- For independent review, invoke `.opencode/agents/interface-reviewer.md` when the environment supports it. The reviewer audits; it does not override user product decisions.

Do not claim a skill was used unless its actual instructions were read and applied.

## Design-first policy

- **No functionality before UI approval.** Phase 1 is specification only. Phase 2 is visual UI with realistic sample data only. Phase 3 is real functionality only after explicit UI approval.
- No arbitrary visual decisions. Use tokens and rules from `docs/design/UI_UX.md` and `docs/design/DESIGN_SYSTEM.md`.
- No unrelated redesigns.
- No generic AI dashboard templates.
- No invented features. Features must be traced to verified legacy behavior or explicitly marked as proposed/unclear and approved.
- No unapproved changes to existing calculation rules. Legacy grade math is read-only reference; preserve semantics unless the user explicitly approves a change.

## Implementation standards (future phases)

- TypeScript, strict where practical.
- Reusable components; separate UI from business logic.
- Semantic HTML and accessible controls.
- Responsive layouts for 320px–desktop.
- Consistent tokens (color, type, spacing, radius, shadow, motion).
- Maintainable structure; no dead code or placeholder hacks shipped as features.
- Local data preservation across normal app updates.

## Verification standards

Before declaring UI work complete (future phases):

- Run the application locally.
- Inspect actual rendered output (not just source).
- Test small mobile screens (320–430px) and desktop screens.
- Check overflow, clipping, and alignment.
- Inspect navigation and focus states.
- Capture screenshots as evidence.
- Perform an independent review (interface-reviewer when available).

Never claim visual verification without actually inspecting the rendered interface.

## Git safety

- Preserve existing work. Inspect Git status before changes.
- Never use destructive Git commands without explicit authorization.
- Never commit, push, pull, merge, rebase, reset, or deploy without explicit authorization.
- Never modify the original TagnaGrado repository.

## Approval gates

1. **Approval 1 — Product and design specification:** user approves product scope, IA, screen inventory, design system, UI/UX rules, PWA architecture.
2. **Approval 2 — Actual visual interface:** user inspects running UI (realistic sample data only) and approves layout, colors, typography, spacing, cards, navigation, responsive behavior, screen composition.
3. **Approval 3 — Functional implementation:** only after explicit UI approval may real functionality be implemented.

Do not interpret a completed phase as approval of the next phase. Do not start Phase 2 automatically. The user has final authority over product scope and visual design.
