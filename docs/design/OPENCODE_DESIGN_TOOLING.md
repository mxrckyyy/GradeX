# OpenCode Design Tooling — Gradex

## Upstream source
- **Repo:** `https://github.com/osmontero/opencode-skills`
- **Cloned for retrieval:** temp clone (read-only source) on 2026-12-05.
- **Exact commit hash:** `3478280631435fcb9e2d85c5f053f8e8e64364b8`

## Installed skills (project-level)

| Skill | Destination | Key files verified | Purpose |
|---|---|---|---|
| designing-frontend-interfaces | `.opencode/skills/designing-frontend-interfaces/` | `SKILL.md`, `LICENSE.txt`, `references/aesthetic-directions.md`, `references/app-styles.md`, `references/color-and-theme.md`, `references/layout-and-composition.md`, `references/motion.md`, `references/typography.md` | Visual direction, tokens, layout, components, motion |
| designing-user-experience | `.opencode/skills/designing-user-experience/` | `SKILL.md`, `references/app-ui-numbers.md`, `references/flow-patterns.md` | Flows, states, forms, tables, copy, feedback |
| building-accessible-interfaces | `.opencode/skills/building-accessible-interfaces/` | `SKILL.md` | WCAG 2.2 AA, semantics, keyboard, ARIA, forms, contrast |
| reviewing-interface-quality | `.opencode/skills/reviewing-interface-quality/` | `SKILL.md` | Evidence-based UI audit rubric |

All four SKILL.md files were read during Phase 1. Their guidance was applied to the design docs (token discipline, state matrix, accessibility requirements, anti-slop rules, review evidence requirements).

## Installed agent

| Agent | Destination | Notes |
|---|---|---|
| interface-reviewer | `.opencode/agents/interface-reviewer.md` | Copied from upstream `agents/interface-reviewer.md`. Original frontmatter preserved (`description`, `mode: subagent`, `permissions` denying edit). Upstream agent license preserved as `.opencode/agents/LICENSE.txt`. |

## Attribution / licenses
- Upstream repo LICENSE preserved as `.opencode/UPSTREAM_OPENCODE_SKILLS_LICENSE`.
- `designing-frontend-interfaces` includes its own `LICENSE.txt` (preserved).
- Agent license preserved as `.opencode/agents/LICENSE.txt`.
- Skills/agent content remains property of upstream authors; copied for use in this project.

## Verification
- All required skill directories exist.
- All referenced files present (including `designing-user-experience` reference to `references/flow-patterns.md`).
- Relative references resolve within installed skill directories.
- Agent frontmatter is valid YAML-like frontmatter as provided upstream.

## Environment discovery note
- OpenCode local skill discovery in this environment also includes global skills from `C:\Users\john marc comeros\.config\opencode\skills` (observed in system skill list). Project-level copies in `.opencode/skills/` are the required Gradex-owned copies and are present.
- The `interface-reviewer` is a subagent file in `.opencode/agents/`. The installed OpenCode environment also exposes similarly named review capability (`interface-reviewer` subagent type) in the system tool description; project-local agent file is preserved for portability and project instruction. If runtime invocation differs, that limitation must be reported during Phase 2 review.

## Usage rule
Do not claim a skill was used unless its actual instructions were read and applied. For Phase 1, the four SKILL.md files and the interface-reviewer agent were read.