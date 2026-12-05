# Phase 1 Design Decisions — Gradex

## Confirmed by user
- Product name: **Gradex** (Grades. Progress. Simplified.).
- Platform: installable PWA, one shared codebase.
- Design: very close to supplied reference.
- Data storage: local-only.
- Project strategy: completely new repository.
- Development order: UI first, functionality afterward.
- No cloud accounts/database required.

## Confirmed by user (2026-12-05) — pending Approval 1
- **Navigation:** Home / Subjects / Progress / Profile (4-item nav). Mobile: floating bottom navigation (per primary reference). Desktop: clean side navigation layout (responsive).
- **Primary screens:** Home, Subjects, Subject Details, Add/Edit Subject, Add/Edit Score, Progress, Profile, Templates (view/manage), Add/Edit Template, What-If Simulator (dedicated planning screen).
- **Score entry:** modal/sheet on mobile, page-capable on desktop (finalize in Phase 2).
- **Color tokens:** dark purple palette starting from reference/prompt + legacy token comparison (see UI_UX.md). Final values after visual tuning/measurement in Phase 2.
- **Typography:** clean geometric sans with tabular numerals; exact font chosen in Phase 2.
- **Grading scale:** **Store-only in v1.** Do not implement Philippine grade transmutation. Keep architecture open to future support. No unverified transmutation rules.
- **What-If Simulator:** **Include in v1** as a dedicated academic planning screen. Phase 2 UI uses sample data; calculations in later approved phase.
- **Templates:** **Include in v1** (viewing and management). Sample data in Phase 2.
- **Fourth tab:** **Profile** (local preferences, grading settings, backup access, app info). No account/cloud functionality.
- **Project root:** `C:\Users\john marc comeros\OneDrive\Desktop\Gradex` (confirmed current workspace).
- **V1 scope:** Confirmed as listed in `docs/design/PHASE_1_APPROVAL_RECORD.md`.

## Assumptions
- Legacy calculation semantics remain authoritative unless user approves changes.
- Desktop copy of TagnaGrado at `C:\Users\john marc comeros\OneDrive\Desktop\TagnaGrado` is a duplicate; canonical legacy reference is `C:\Users\john marc comeros\TagnaGrado` per prompt.
- Reference PNGs in Downloads (`tagna inspo ui.png`, `tagnagrado inspo ui.png`) were earlier candidates; the in-project verified primary reference is `docs/design/references/Gradex UI.png`.

## Resolved / remaining open questions
1. **Resolved:** Primary reference image is `docs/design/references/Gradex UI.png` (PNG, 4260×1808, 974,261 bytes, decoded successfully).
2. **Resolved:** Philippine grading scale = store-only in v1; no transmutation.
3. **Resolved:** What-If Simulator included in v1 (dedicated planning screen).
4. **Resolved:** Templates included in v1.
5. **Resolved:** Fourth tab = Profile.
6. **Resolved:** Desktop navigation = responsive (floating bottom mobile, clean side nav desktop).
7. **Resolved:** Project root = `C:\Users\john marc comeros\OneDrive\Desktop\Gradex`.
8. **Resolved:** V1 scope confirmed as listed.
- **Remaining:** no blocking product-scope questions for Approval 1; visual measurement/font finalization happens in Phase 2.