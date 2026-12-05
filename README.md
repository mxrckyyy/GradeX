# Gradex

**Grades. Progress. Simplified.**

Gradex is an offline-first academic grade-tracking Progressive Web App (PWA) built with React, TypeScript, Vite, and Tailwind CSS v4. It helps students organize subjects, record scores, monitor progress, and plan hypothetical outcomes using local-only data stored on the device.

Gradex v1 is local-first: there are no accounts and no cloud synchronization. Your academic data stays in your browser's local storage (IndexedDB).

## Features

- **Subject management** — create, edit, and delete subjects with units and optional GWA exclusion.
- **Grading components** — define weighted components (weights must total 100%, with the approved tolerance) and configurable drop-lowest rules.
- **Score entry and editing** — record scores per component, edit/delete entries, and keep missing scores distinct from recorded zero scores.
- **Grade calculations** — current grade, pessimistic/realistic/optimistic predictions, remaining weight, and required-score calculations.
- **GWA and progress analytics** — subject progress and overall GWA/progress views based on saved data.
- **What-If Simulator** — try hypothetical scores without changing saved academic records.
- **Templates** — save reusable component structures and apply them when creating a new subject (new component IDs, empty scores).
- **Profile settings** — local preferences (grading scale, passing mark, target grade). The Philippine grading scale is **store-only in v1** and does not perform grade transmutation/conversion.
- **Backup and restore** — export a local JSON backup and restore it after validation/preview/confirmation (restore replaces existing local data).
- **PWA/offline behavior** — installable app shell where supported, with offline access after a successful initial load and user-controlled service-worker updates.

## Technology Stack

- **React 19** + **TypeScript**
- **Vite 8** (build/dev tooling)
- **Tailwind CSS v4**
- **React Router** (client-side routing)
- **IndexedDB** (local persistence via browser storage)
- **Vitest** + **fake-indexeddb** (automated tests)

## Requirements

- **Node.js** and **npm** installed locally.
- A modern browser for running the app (Chromium-based browsers provide the most complete PWA install experience; behavior varies by browser/device).

No specific Node.js version is pinned in this repository configuration; use a current Node.js LTS version compatible with the project dependencies.

## Installation

Install dependencies (uses the existing `package-lock.json`):

```bash
npm ci
```

Start the local development server:

```bash
npm run dev
```

Vite will print the local URL in the terminal.

## Available Scripts

These scripts are defined in `package.json`:

- `npm run dev` — starts the Vite development server.
- `npm run build` — runs TypeScript typecheck (`tsc --noEmit`) and creates a production build with Vite.
- `npm run typecheck` — runs TypeScript type checking only.
- `npm run lint` — currently runs TypeScript type checking (`tsc --noEmit`).
- `npm test` — runs the Vitest test suite (`vitest run`).
- `npm run preview` — serves the production build locally with Vite preview.

## Project Structure

```text
src/
  components/    Shared UI components (layout, cards/modals/inputs, PWA status)
  pages/         Route screens (Home, Subjects, SubjectDetails, Progress, Simulator, Templates, Profile)
  db/            IndexedDB client/schema/bootstrap
  repositories/  IndexedDB repository layer (subjects, templates, settings, meta)
  hooks/         React hooks for loading/mutating app data
  lib/
    grading/     Pure grading/validation/calculation engine
    subjects/    Subject service logic and metrics
    templates/   Template service logic
    backup/      Backup export/import/validation/restore logic
    settings/    Settings validation/service logic
  pwa/           Service worker registration and PWA status hook
  types/         Shared TypeScript types

docs/
  architecture/  Architecture, stage reports, roadmap, release-readiness docs
  design/        Product/design documentation and references
  qa/            QA reports and evidence (screenshots may be ignored by Git)
public/          Static assets, manifest, icons, service worker
```

## Local Data and Privacy

- Gradex stores academic data locally in your browser's **IndexedDB** database (`gradex-db`).
- The app does **not** currently synchronize data across devices and does not require an account.
- Clearing browser site data/storage for Gradex can remove locally stored academic data.
- Export a backup regularly and keep it somewhere safe.
- To move to another device/browser, export a backup from the original device and restore it on the new one.
- Hosting the app (for example, on Vercel) serves the web app files; it does **not** sync IndexedDB data between users or devices.

## Backup and Restore

Gradex supports local JSON backup/restore from the **Profile** page:

1. **Export** a backup JSON file.
2. **Keep the file safe** (it contains your local Gradex data).
3. **Restore** by selecting a backup file, reviewing the preview, and explicitly confirming.

Important behavior (v1):
- Restore **replaces existing local data** (it does not merge).
- Backup data is validated before restore.
- Invalid/incompatible backups are rejected.

## PWA Installation and Offline Behavior

- Gradex includes a web app manifest and service worker for installable/offline-capable behavior where supported.
- After a successful initial load, the app shell can be available offline (subject to browser/device behavior).
- Service worker updates are designed to be user-controlled (refresh to apply an available update).
- Installation steps vary by browser/platform (for example, browser install prompt/menu or mobile "Add to Home Screen").

A successful local build/preview does **not** replace real-device PWA QA.

## Development and Verification

Run tests:

```bash
npm test
```

Run type checking:

```bash
npm run typecheck
```

Create a production build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## Deployment Status

Gradex is **not claimed as production-deployed** by this README unless a verified deployment is documented.

Planned Vite deployment guidance (for a future approved deployment stage):
- Build command: `npm run build`
- Output directory: `dist`

No Vercel/GitHub Actions/CI configuration is included as part of this stage.

## Project Status and Known Limitations (v1)

Current v1 scope includes local subject/grade tracking, templates, what-if simulation, backup/restore, and PWA/offline-capable app-shell behavior.

Known limitations / deferred items:
- **Real-device PWA QA signoff is required before v1 release** (Android/iOS install, offline, restore, update flow).
- Formal accessibility audit remains outstanding (screen reader/contrast/full manual audit).
- Philippine grading scale selection is **store-only in v1** (no transmutation/conversion).
- No cloud sync, no accounts, no multi-device data sync.
- Restore is full replacement (no merge/selective restore).

## Documentation

- `docs/architecture/` — architecture notes, stage reports, roadmap, release-readiness docs
- `docs/design/` — product/design documentation and references
- `docs/qa/` — QA reports and evidence

## License

No license file is currently included in this repository.
