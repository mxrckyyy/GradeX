# Technical Architecture — Gradex (Phase 3A Proposal)

> Phase 3A planning complete. Stage 1 (DB foundation) implemented; see `STAGE_1_IMPLEMENTATION_REPORT.md`. No UI-to-DB wiring, no grading engine, no backup/PWA. Future stages require explicit authorization.

## Current state (verified)
- Stack: React 19 + TypeScript + Vite + Tailwind v4 + React Router + Lucide.
- UI-only: pages use local `useState` and `src/data/sampleData.ts`.
- No persistence, no grading engine, no backend.
- Routes: `/`, `/subjects`, `/subjects/:id`, `/subjects/:id/simulator`, `/simulator`, `/progress`, `/templates`, `/profile`.
- Shared UI: `Layout`, `ui.tsx` primitives.

## Target architecture (local-first)

### Layers
1. **UI (existing pages/components)** — render, collect input, dispatch actions.
2. **Application hooks/services** — `useSubjects()`, `useTemplates()`, `useSettings()`, `useBackup()`; orchestrate validation + repo + derived calculations.
3. **Domain/engine (pure TS)** — grading calculations, validation, selectors. No React, no IndexedDB.
4. **Data access (repositories)** — IndexedDB CRUD/transactions. No UI.
5. **Storage (IndexedDB)** — local persistence.

### Proposed folder structure (incremental)
```
src/
  types/            (extend existing)
  domain/           (validation, constants)
  engine/           (gradeEngine, analytics)
  db/               (idb client, migrations, schema)
  repositories/     (subjectsRepo, templatesRepo, settingsRepo, backupRepo)
  services/         (app actions/use-cases)
  hooks/            (React hooks wrapping services)
  data/             (sampleData retained for dev/demo only; not source of truth)
  pages/            (existing, connect gradually)
  components/       (existing)
```

## State management
- Prefer lightweight React state + custom hooks over adding a global store dependency.
- Load initial data from IndexedDB on app start; expose loading/error states.
- Mutations: validate -> repo write -> refresh/update local state.
- Derived values (grades/GWA/progress) computed via pure engine functions from current data (memoized in UI).

## Error handling
- Domain validation returns structured errors (field/message).
- Repo errors surfaced as user-safe messages; console logs for debug only.
- No raw IndexedDB errors shown to user.

## Key boundaries
- Engine functions are pure and testable.
- UI never writes directly to IndexedDB.
- What-If simulator uses in-memory copies/hypothetical values only.
- Backup import validates before replacing data.

## Dependency policy
- No new runtime deps in Phase 3A. Future stages may propose minimal deps (e.g. `idb` or `zod`/`vitest`) with justification; install only after approval.

## Compatibility with existing UI
- Keep route structure and visual components.
- Replace sample-data imports with hooks/services incrementally per screen.
- Preserve null-vs-zero rendering and existing interaction patterns.