# Quality Scoring (Module D)

Stand: 2026-04-11 (Phase 0)

## Goal

Expose a **0–100 tournament schedule quality score** plus per-team breakdown for admins — readable, deterministic, aligned with Module B/C signals.

## Formula (proposed)

Start at 100; subtract penalties; clamp `[0, 100]`.

| Signal | Severity | Suggested penalty |
|---|---|---|
| Critical field overlap | critical | −25 each (cap −50) |
| Critical team double-book | critical | −25 each (cap −50) |
| Live match without field | critical | −20 |
| Min-rest hard violation | critical | −15 each (cap −45) |
| Rest below preferred | warning | −3 each (cap −15) |
| Delay above threshold | warning | −2 each (cap −10) |
| Predicted end past soft deadline | warning | −8 |
| Large idle field gap | hint | −1 each (cap −5) |
| Unassigned upcoming field | hint | −2 each (cap −8) |
| Plan-preview structural warning | warning | −5 each (cap −20) |

If any **critical** remains → UI label „Nicht produktionsreif“ even if score > 0; readiness = `blocked`.

If inputs incomplete → score `null` + readiness `unknown` (do not show fake 85).

## Team breakdown

For each team id:

- matches count
- min / avg / max rest minutes
- hard rest violations
- field hop count
- contribution to total penalty

Sort worst-first for admin focus.

## Implementation placement

- Pure: `src/lib/schedule/quality/score.ts` (+ checks)
- Shared evaluators with optimizer soft/hard modules (single source)
- UI: compact meter on Control HQ + detail on Spielplan

## Fixtures

Golden JSON fixtures per format (RR, groups-KO, CL, Bambini) with expected score bands — local only.
