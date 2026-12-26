# Schedule Optimizer (Module C)

Stand: 2026-12-26 (Phase 3 – preview implementation)

## Goal

Propose field/time reorderings that improve rest fairness, compact flow, or keep the original plan — **without** changing competition topology, pairings, or official results.

## Non-goals (Phase 3)

- Paid AI / LLM scheduling
- Persist / apply to production schedules
- Changing completed/live official scores
- Phase 4 apply path

## Inputs

- Competition format (`round-robin` | `groups-knockout` | `champions-league` | `bambini`)
- Existing matches (ids, pairings, field, `scheduled_at`, duration, status, pause, manual override)
- Fields, duration, break, minimum rest, lunch, start time

## Hard rules (never silently relaxed)

1. No two matches on the same field overlapping
2. No team double-booked overlapping windows
3. Bambini dual 3v3: same pairing on two fields at the same kickoff is one encounter, not a same-team conflict; pairs move together
4. Freeze `live` / `completed` / `cancelled` / paused / `manualOverride`
5. Minimum rest is hard
6. Pairings, match counts, group/KO assignment stay as stored
7. KO starts after group/league; later KO rounds after earlier rounds
8. Unsolvable plans return explicit reasons

## Soft goals (measured, not invented scores)

- Fair rests (variance, mean)
- Short waits
- Even field load
- Fewer field hops
- Home/away balance (reported; pairings stay)
- Stay duration spread
- Change count vs original

## Variants

| ID | Objective |
|---|---|
| A · fairness | Prefer longer preferred rest (`2 × minimum`), then lower rest variance |
| B · compact | Earliest feasible packing under hard rest; minimize end time |
| C · minimal | Keep original if hard-feasible; otherwise repair with greedy placement |

## Algorithm

1. Validate current plan with `detectConflicts` plus hard rest/topology checks
2. Freeze immovable matches
3. Deterministic greedy placement on a time grid, then bounded swaps
4. Caps: ~250 ms default, ≤ 5k iterations; 60-team groups supported
5. Emit preview diff only

## UI

Spielplan → **Spielplan optimieren**. Preview shows original vs optimized kickoffs/fields, changed matches, rest per team, conflicts before/after, change count, rationale, variant picker.

Theme: Admin light tokens by default; dark only under `[data-admin-theme="dark"]`. Not OS `prefers-color-scheme`.

## Apply

Deferred to Phase 4. Phase 3 server action is SELECT-only.
