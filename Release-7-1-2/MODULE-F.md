# Module F – Smart Helper Knockout Control

Stand: 2026-12-26

Exact Owner Module-F documents were not in the repo. Implementation follows the P0 list in the operations continuation.

## Assumptions

- No new remote migration. Existing helper RPCs, `tournament_matches` participant columns, and CL seed fill are reused.
- Groups-KO auto-fill runs only when a KO bracket already exists. Missing KO is not auto-generated (that would create times/fields).
- Helper finish remains successful if post-finish fill/advance fails (best-effort). Admin can retry via existing KO fill / result paths.
- Helpers cannot assign KO teams, substitute teams, or move matches.

## P0

| Item | Status |
|---|---|
| Auto qualification after helper/admin finish | CL seed fill + groups-KO empty-slot fill |
| Manual KO team assignment | Existing `saveKnockoutMatchAction` / KO cockpit |
| Automatic winner advancement | `planKnockoutAdvancement` after finish |
| Helper security | Session tournament scope, field grants via existing RPCs, service-role writes filtered by `tournament_id` |

## Code

- `src/lib/db/knockout-post-finish.ts`
- `src/lib/schedule/groups-knockout-fill.ts`
- `src/lib/schedule/knockout-advance.ts`
- Helper/admin finish hooks
