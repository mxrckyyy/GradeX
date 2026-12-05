# Backup & Restore Specification — Gradex (Phase 3A Proposal)

> Planning only. No file processing implementation in this phase.

## Goals
- Local user-controlled backup/restore.
- Safe validation before any data replacement.
- No cloud.

## Backup format (JSON)
```json
{
  "app": "Gradex",
  "backupVersion": 1,
  "schemaVersion": 1,
  "exportedAt": "2026-12-05T00:00:00.000Z",
  "data": {
    "subjects": [],
    "templates": [],
    "settings": { "gradingScale": "percentage", "passingMark": 75, "targetGrade": 85 }
  }
}
```

## Export
- Source: IndexedDB repos.
- Validate/serialize current state.
- Filename suggestion: `gradex-backup-YYYYMMDD-HHMMSS.json`.
- UI: preview counts before download/share.

## Restore flow
1. User selects JSON file.
2. Parse JSON safely (handle malformed JSON).
3. Validate structure/version/app identity.
4. Validate domain objects (subjects/templates/settings) using same rules as app.
5. Show preview: exportedAt, counts (subjects/templates/units), schemaVersion.
6. Require explicit confirmation ("Restore backup" / "Cancel"). Warn: replaces local data.
7. Apply as all-or-nothing transaction (replace subjects/templates/settings/meta as needed).
8. Show success/failure message.

## Validation rules
- `app === "Gradex"`, supported `backupVersion`.
- `data.subjects/templates` arrays.
- No duplicate subject/template IDs.
- All entities pass domain validation.
- Reject unknown/missing required fields (or migrate if supported version).

## Conflict/duplicate handling
- v1 restore strategy: **full replace** after confirmation (simplest/safest). No merge.
- If user wants merge later, design separate feature.

## Safety
- Never partially write on validation failure.
- Keep restore preview read-only.
- Consider optional "export current data before restore" prompt in UI (future enhancement).

## Errors
- Invalid JSON: "The selected file is not a valid Gradex backup."
- Wrong app/version: clear incompatible message.
- Validation errors: show count + first few details.