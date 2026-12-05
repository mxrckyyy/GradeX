# Information Architecture — Gradex

## Navigation model (confirmed by user; Approval 1 pending)

Primary (4 destinations):
1. **Home** (`/`) — dashboard overview
2. **Subjects** (`/subjects`) — subject list
3. **Progress** (`/progress`) — analytics/insights
4. **Profile** (`/profile`) — settings, templates, data, app info

**Responsive navigation (confirmed):** mobile = floating bottom navigation (per primary reference). Desktop = clean side navigation layout with the same destinations. No account/cloud functionality.

Secondary routes (not in bottom nav):
- `/subjects/new` — add subject
- `/subjects/:id` — subject details
- `/subjects/:id/edit` — edit subject
- `/subjects/:id/components/:componentId/scores/new` — add score (or modal/sheet)
- `/subjects/:id/components/:componentId/scores/:scoreId/edit` — edit score
- `/subjects/:id/simulator` — What-If Simulator (dedicated planning screen; v1 included)
- `/templates` — templates list
- `/templates/new` — create template
- `/templates/:id/edit` — edit template

## Screen inventory

| Screen | Purpose | Entry points | Main content | Primary action | Secondary actions | Responsive behavior | Empty/error states |
|---|---|---|---|---|---|---|---|
| Home | Quick academic overview | App launch, bottom nav | Hero overall GWA card, summary stats, subject snapshot/list | Add subject / open subject | View all subjects, open profile | Single column mobile; 2-col cards desktop | No subjects; loading skeleton; calc unavailable |
| Subjects | Manage/browse subjects | Bottom nav, Home "View all" | Subject cards/list with grade/progress/units | Add subject | Open detail, search/filter (future-safe) | Stacked cards mobile; grid/table desktop | No subjects; no results |
| Subject Details | Understand one subject | Subject card tap | Subject grade, progress, components, scores, prediction/needed score | Add score | Edit subject, simulate, delete | Sections stack mobile; two-pane desktop possible | No components/scores; invalid data |
| Add/Edit Subject | Create or modify subject | Add button, edit action | Name, units, exclude-from-GWA, components editor (name/weight/dropLowest) | Save subject | Cancel, apply template, add/remove component | Single column form; sticky actions on mobile | Validation errors inline |
| Add/Edit Score | Record/update a score | Component action in Subject Details | Label, score, max score, date | Save score | Cancel, delete score | Modal/sheet on mobile or full page; full page desktop | Validation errors |
| Progress / Analytics | See trends and standing | Bottom nav | GWA, average-by-subject chart, completion, needs-attention, summary | Open subject needing attention | View subjects | Chart + cards stack mobile; dashboard grid desktop | No subjects; no graded data |
| Templates | Reuse component structures | Profile link | Template list | Create template | Edit/delete template | List/cards | No templates |
| Add/Edit Template | Create/edit template | Templates screen | Name, components (name/weight/dropLowest) | Save template | Cancel, delete | Single column form | Validation errors |
| Profile | Preferences and data safety | Bottom nav / side nav | Grading scale, passing mark, target, backup/restore, app info | Save preferences | Create backup, restore backup | Stacked sections | Restore validation errors |
| Confirmation dialogs | Prevent accidental loss | Delete/restore actions | Specific consequence message | Confirm destructive action | Cancel (default focus) | Dialog/sheet | N/A |
| Not found / recovery (web) | Handle bad URL | Direct URL | Plain message + link home | Go to Home | Open Subjects | Centered | N/A |

## Navigation decisions

- **Mobile nav:** floating bottom nav with 4 items (Home, Subjects, Progress, Profile), matching reference.
- **Desktop nav:** clean side navigation layout (responsive) with same destinations; do not force mobile floating nav onto large desktop screens.
- **Add/Edit Subject:** full page (complex form with dynamic component rows).
- **Add/Edit Score:** modal/sheet on mobile, page-capable on desktop (small focused form; preserves subject context). Final choice in Phase 2; default to sheet/modal.
- **Delete/Restore confirmations:** dialog (blocking, explicit). Restore must preview before confirm.
- **What-If Simulator:** dedicated planning screen (v1 included), reached from Subject Details; UI in Phase 2 with sample data, calculations in later approved phase.
- **Templates:** included in v1 under Profile (viewing/management) with dedicated routes.

## User flows (key)

1. **First use:** Home empty state → Add Subject → enter components/weights → save → Home shows subject snapshot.
2. **Record grade:** Subjects/Home → Subject Details → Add Score → save → current grade/progress updates.
3. **Check progress:** Progress tab → view GWA/chart/needs-attention → open subject.
4. **Backup:** Profile → Create backup → share/download file.
5. **Restore:** Profile → Restore → pick file → validate/preview → confirm replace → success.

## State coverage (required for all data screens)
Per `designing-user-experience`: empty (first use), no results (where applicable), loading, partial/error, success confirmation. Destructive actions require confirm/undo pattern; restore is irreversible replace so it requires explicit confirmation + preview.