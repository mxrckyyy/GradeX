# Phase 1 Approval Record — Gradex

## Status
- **Approval 1 (Product and Design Specification):** **GRANTED (explicitly by user in chat, 2026-12-05).**
- This record captures the confirmed product decisions and the specification package that was approved for Phase 2 UI implementation (UI-only, no real calculations/persistence/backend).

## Project root (confirmed)
- `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`

## Primary visual reference (approved/verified)
- **File:** `docs/design/references/Gradex UI.png`
- **Format:** PNG (verified signature)
- **Dimensions:** 4260 × 1808 px
- **Size:** 974,261 bytes
- **Decoding:** Successful (verified)
- **Role:** Authoritative primary visual reference for Gradex. Must be inspected before Phase 2 visual implementation.
- Reference rules: `docs/design/references/README.md`

## Confirmed v1 product decisions (user-confirmed, 2026-12-05)

| # | Decision | Confirmed choice |
|---|---|---|
| 1 | Philippine grading scale | **A — Store-only in v1.** Do not implement Philippine grade transmutation. Keep architecture open to future support. |
| 2 | What-If Simulator | **A — Include in v1.** Dedicated planning screen. Phase 2 builds UI with sample data; calculations implemented in a later approved phase. |
| 3 | Templates | **A — Include in v1.** Template viewing and management screens. Sample data during Phase 2. |
| 4 | Fourth navigation tab | **A — Profile.** Local preferences, grading settings, backup access, app information. No account/cloud functionality. |
| 5 | Desktop navigation | **A — Responsive navigation.** Floating bottom navigation on mobile (following primary reference). Clean side navigation layout on desktop. |
| 6 | Project root | **A — Keep confirmed current workspace:** `C:\Users\john marc comeros\OneDrive\Desktop\Gradex` |
| 7 | V1 feature scope | **A — Confirmed as listed.** |

## Confirmed v1 feature scope
Included in v1 UI scope (Phase 2 UI with sample data only; functionality later after Approval 2/3 as applicable):
- Home dashboard
- Subjects management
- Subject details
- Grading components and weights
- Score entries (preserving null versus zero)
- Drop-lowest configuration
- Grade prediction scenarios
- Required-score calculation
- Progress and analytics
- What-If Simulator (dedicated planning screen)
- Templates (viewing and management)
- Profile and grading preferences
- Backup export / restore preview

## Confirmed navigation decisions
- **Mobile (primary reference):** floating bottom navigation with 4 items: **Home / Subjects / Progress / Profile**.
- **Desktop:** clean side navigation layout (responsive adaptation). Same destinations/IA.
- **No account/cloud functionality** in Profile.

## Confirmed grading-scale decision
- **Philippine scale:** store-only in v1. No transmutation implementation. Data model/settings may preserve scale selection; no unverified transmutation rules.
- Future transmutation support remains architecturally possible only when exact rules are provided and approved.

## Remaining limitations / unresolved items
- Pixel-level visual measurements from `Gradex UI.png` still need to be extracted during Phase 2 (model did not perform pixel measurement; file is verified present/readable). No invented color/dimension values.
- Philippine transmutation rules not provided (intentionally deferred/store-only).
- Real calculations, persistence, service worker, and PWA install behavior are not implemented (Phase 1 only).
- Exact font selection/license confirmation to be finalized during Phase 2 visual implementation.
- Any transmutation rule set, if later requested, requires exact user-provided rules and explicit approval.

## Explicit Approval 1 status
- **Approval 1:** **GRANTED** — user explicitly approved the completed Gradex Product and Design Specification in chat (2026-12-05) and authorized Phase 2 UI implementation (UI-only scope).
- Phase 2 must remain UI-only: no real grade calculations, no persistence, no backend/auth/cloud.