# Schedule Optimizer (Module C)

Stand: 2026-12-11 (Phase 0 – contract only; no implementation)

## Goal

Propose **field/time reordering and pause adjustments** (and limited pairing-preserving moves) that improve rest fairness and reduce conflicts — **without** silently changing competition topology or official results.

## Non-goals

- Paid AI / LLM scheduling
- Auto-apply without preview+confirm
- Changing completed/live official scores
- Full regen when a substitute patch would suffice (that is Module E)

## Inputs

- Competition format + config (`competition-config`, league config)
- Participants / groups
- Existing match list (ids, pairings, field, scheduled_at, duration, status)
- Fields list
- Optimizer settings (defaults + optional tournament overrides):
  - `minRestMinutes` (hard)
  - `preferredRestMinutes` (soft)
  - `pauseBetweenMatchesMinutes`
  - `daySoftEnd` (soft deadline)
  - Bambini dual-3v3 flags
  - Search caps (`maxIterations`, `maxMs`)

## Hard rules (must never violate in a valid plan)

1. No two matches on same field overlapping in predicted/scheduled window
2. No team double-booked overlapping windows
3. Respect match `status`: do not move `live` / `completed` / `cancelled` kickoffs via optimizer (time-shift of scheduled only; live handled by existing Control Assistant)
4. Respect minimum rest between matches for same team
5. Bambini: preserve dual 3v3 field pairing rules (two parallel 3v3 where configured); no scoring assumptions
6. Champions League: preserve league phase pairing set + KO bracket seed integrity; do not invent cross-phase pairings
7. Groups-KO / RR: do not drop/add matches vs expected count from plan-preview validators
8. Critical conflicts remaining after optimize must surface as `blocked` readiness — never masked

## Soft goals (scored)

- Maximize rest fairness (minimize variance of team rest gaps)
- Minimize predicted end past soft deadline
- Reduce large idle gaps on fields
- Prefer stable field assignments (fewer team field hops) when cost-neutral
- Prefer smaller total displacement from original `scheduled_at`

## Algorithm sketch (pure TS)

1. **Validate** current plan with existing `plan-preview` / conflict detectors → baseline quality
2. **Freeze** immovable matches (live/completed/cancelled)
3. **Search** neighborhood: swap scheduled slots among movable matches on compatible fields; optional micro-shifts by pause quantum
4. Bound by iteration/time; keep best feasible by soft score subject to hard feasibility
5. Emit **PreviewDiff**: list of `{ matchId, from, to }` + conflict delta + quality delta
6. UI Confirm → **Revalidate** against fresh row versions → Apply via existing shift/apply paths or additive optimizer apply action

Deterministic given same inputs + seed (document seed in preview payload).

## Bambini dual 3v3

- Treat paired fields as a unit when `dual3v3` config active
- Parallel slots must stay synchronized start times
- Optimizer may only move pairs together

## CL specials

- League matches: optimize timetable only; pairings fixed from `buildLeagueFixtures`
- KO: only schedule/field of existing KO nodes; seeds/slots from knockout helpers unchanged

## Concurrency-safe apply

```
preview(planHash) → user confirm → reload matches →
assert planHash / row_versions → apply batch →
on conflict: abort, return code conflict (map 40001)
```

No partial silent apply across tournaments.

## Integration points

- Preview UI: Spielplan + Control HQ panel „Optimierungsvorschlag“
- Reuse conflict assistant patterns (propose → impact → confirm)
- Quality Module D consumes same evaluation functions

## Owner clarifications (2026-12-11)

- Never alter finished/live/paused matches (hard freeze includes paused live).
- Apply path must be fully atomic; if batch apply cannot be atomic with current RPCs, stop and propose a dedicated atomic RPC/migration for Owner freigabe before shipping apply.

