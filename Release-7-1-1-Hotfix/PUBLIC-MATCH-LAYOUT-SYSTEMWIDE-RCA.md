# Public Match Layout — Systemwide RCA

Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151

## Root cause

One shared `LiveMatchCard` was rewritten to a **single vertical stack** (`teams-above-score`) for multi-field live polish. Call sites for **next**, **schedule live**, and **finished** kept using the same component without a layout discriminator, so:

1. **Next matches** rendered home → away → score/VS below → tall empty mid-card.
2. **Schedule live/paused** rendered score/timer under teams instead of between them.
3. **Multi-live** VS/teams could still look vertically offset when sponsor field names wrapped into different heights (meta mixed with badge on one flex-wrap line).

Not a CSS override bug and not tournament-specific data — **shared component + missing layout variants**.

## Architecture fix

`resolvePublicMatchLayout()` in `src/lib/live/public-match-layout.ts`:

| Layout | When | Body |
|---|---|---|
| `stack-vertical` (A) | `equalMultiLive` or featured live | LIVE → field band → home → VS → away → score → clock → progress |
| `row-vs` (B) | `variant === "next"` | meta → home · VS · away (compact) |
| `row-score` (C/D) | schedule live or completed | meta → home · score(/clock) · away |

Bambini (`hideScore`) still shows `VS` in the center score slot — no valuations added.

Helper UI is untouched (separate components).
