# IndexedDB Design — Gradex (Phase 3A Proposal)

> Stage 1 foundation implemented (native IndexedDB, `gradex-db` v1). See `STAGE_1_IMPLEMENTATION_REPORT.md`. Future stages remain planning-only until explicitly authorized.

## Database
- **Name:** `gradex-db`
- **Version:** `1` (initial). Increment for schema migrations.
- **Library:** native IndexedDB API or small wrapper (`idb`) — decision at implementation time (prefer minimal dependency; `idb` acceptable if approved).

## Object stores
| Store | Key path | Value | Notes |
|---|---|---|---|
| `subjects` | `id` | Subject | main entity |
| `templates` | `id` | Template | reusable grading structures |
| `settings` | `key` (fixed `"app"`) | AppSettings record | singleton |
| `meta` | `key` | metadata rows | schemaVersion/app info/migration markers |

## Indexes
- `subjects.by_name` on `name` (optional convenience)
- `subjects.by_updatedAt` on `updatedAt` (optional)
- `templates.by_name` on `name` (optional)

No indexes needed for scores/components because they are nested inside subject (matches current UI model and simplifies transactions).

## Repository interfaces (proposed)
```ts
interface SubjectsRepo {
  list(): Promise<Subject[]>
  get(id: string): Promise<Subject | undefined>
  put(subject: Subject): Promise<void>
  delete(id: string): Promise<void>
  bulkPut(subjects: Subject[]): Promise<void>
  clear(): Promise<void>
}
```
Similar for templates/settings/meta. Backup service coordinates across repos.

## Transactions
- Single-store CRUD: one readwrite transaction per operation.
- Restore/import: one transaction across `subjects`,`templates`,`settings`,`meta` (all-or-nothing). Validate before transaction.
- Read-only views: readonly transactions.

## Initialization
- On app startup: open DB -> run migrations -> ensure defaults (settings row, meta row) -> load data.
- Default settings: `{ gradingScale:'percentage', passingMark:75, targetGrade:85 }`.

## Migrations
- Use versioned `onupgradeneeded` handlers.
- v1: create stores/indexes, seed defaults.
- Future versions: additive migrations; transform data with guards; never drop data without backup/export prompt.
- Store `schemaVersion` in `meta`.

## Validation & safety
- Validate domain objects before writes.
- Reject invalid backups before restore transaction.
- Keep import as "preview -> confirm -> replace-all transaction".
- On migration/read error: surface recovery UI and offer export of raw readable data when possible.

## Error handling
- Wrap DB calls; map to typed `Result`/error messages.
- Handle `QuotaExceededError`, blocked upgrade, unavailable IndexedDB (private mode limitations) with clear UI message.

## LocalStorage
- Not primary DB. Only optional non-critical UI flags may be considered later (not required). No academic records.