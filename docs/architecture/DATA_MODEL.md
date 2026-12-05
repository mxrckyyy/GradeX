# Data Model — Gradex (Phase 3A Proposal)

> Planning only. No code/schema implementation in this phase.
> Grounded in existing UI types (`src/types/index.ts`) and Phase 1 verified legacy behavior.

## Principles
- Local-only, offline-first data.
- Preserve distinction: **missing/unrecorded score = `null`**; **recorded zero = `0`**.
- Minimal fields; no cloud/account fields.
- IDs are app-generated strings (UUID/ULID-like) created at write time (implementation stage).
- Timestamps are ISO strings (`createdAt`, `updatedAt`) for audit/migration safety.

## Core entities

### Subject
| Field | Type | Required | Notes |
|---|---|---:|---|
| `id` | string | yes | unique |
| `name` | string | yes | non-blank |
| `units` | number | yes | > 0 |
| `excludeFromGWA` | boolean | no | default `false` |
| `components` | GradeComponent[] | yes | >=1 component |
| `createdAt` | string (ISO) | yes | |
| `updatedAt` | string (ISO) | yes | |

### GradeComponent
| Field | Type | Required | Notes |
|---|---|---:|---|
| `id` | string | yes | unique within subject |
| `name` | string | yes | e.g. Quizzes |
| `weight` | number | yes | 0-100; all component weights in subject total 100 |
| `dropLowest` | number | no | integer >=0; only meaningful when scores exist |
| `scores` | Score[] | yes | may be empty |

### Score (ScoreEntry)
| Field | Type | Required | Notes |
|---|---|---:|---|
| `id` | string | yes | unique within component |
| `label` | string | yes | e.g. Quiz 1 |
| `score` | number \| null | yes | `null` = not recorded/missing; numeric = recorded (including 0) |
| `maxScore` | number | yes | > 0 |
| `date` | string (ISO date) | no | optional |

**Validation:** if `score` is numeric: `0 <= score <= maxScore`.

### Template
| Field | Type | Required | Notes |
|---|---|---:|---|
| `id` | string | yes | |
| `name` | string | yes | |
| `components` | TemplateComponent[] | yes | >=1; weights total 100 |
| `createdAt` | string | yes | |
| `updatedAt` | string | yes | |

### TemplateComponent
| Field | Type | Required | Notes |
|---|---|---:|---|
| `name` | string | yes | |
| `weight` | number | yes | 0-100 |
| `dropLowest` | number | no | integer >=0 |

Templates carry no scores/subject IDs.

### Settings (AppSettings)
| Field | Type | Required | Notes |
|---|---|---:|---|
| `gradingScale` | `'percentage' \| 'philippine'` | yes | **store-only in v1**; no transmutation |
| `passingMark` | number | yes | 0-100, default 75 |
| `targetGrade` | number | yes | 0-100, default 85 |
| `updatedAt` | string | yes | |

### AppMeta / Backup metadata
| Field | Type | Required | Notes |
|---|---|---:|---|
| `schemaVersion` | number | yes | IndexedDB/app schema version |
| `appVersion` | string | yes | e.g. 0.1.0 |
| `exportedAt` | string | yes (backup) | ISO timestamp |
| `app` | string | yes (backup) | `"Gradex"` |

## Derived (not stored as source of truth)
Computed by grading engine on demand:
- component percent, component weighted contribution
- subject current grade, progress, remaining weight
- pessimistic/realistic/optimistic predictions
- required score for target
- GWA (unit-weighted, excludes `excludeFromGWA` and ungraded/invalid subjects)

## Optional/unused in v1 (not required)
- **Academic term/period:** not present in current UI/spec; do not add unless user requests. Can be a future optional field.
- **What-If scenario entity:** transient UI state only (do not persist real hypothetical overrides into subject records). May be represented as in-memory type.

## What-If scenario (in-memory only)
```ts
type WhatIfScenario = {
  subjectId: string
  targetGrade: number
  plannedScorePercent?: number
  hypotheticalScores?: Record<scoreId, number | null> // UI-only, never persisted as real scores
  scenarioMode: 'conservative' | 'target' | 'stretch' | 'custom'
}
```
Stored only in component state / transient app state. Never written to IndexedDB subject records.

## Relationships
- Subject 1..* GradeComponent
- GradeComponent 1..* Score
- Template 1..* TemplateComponent
- Settings singleton
- Backup contains subjects + settings + templates + metadata

## Migration notes
- Existing UI `Subject` type lacks timestamps; add with defaults during migration.
- Existing `TemplateComponent` has no id (ok; templates are replaced as whole object). Keep stable shape.
- Keep field names compatible with verified legacy semantics where practical (`excludeFromGWA`, `dropLowest`, `score: null`).