# Multi-Field Public Live Regression

Stand: 2026-12-10 · PR #151 · Equal multi-live cards (Owner visual finding)

## Implemented / preserved

- Public live shows **all** tournament fields (independent of helper grants)
- `LiveSchedulePanel`: default filter **Alle Felder**; optional real field names when >1
- **Multi-live (≥2):** shared heading **„Läuft gerade“** + equal featured cards in responsive grid (`data-live-equal-grid`)
  - 2 live → 2 equal columns
  - 3 live → 3 equal columns (xl)
  - more → dynamic 2/3/4 grid
- **Single live / next:** previous featured primary card presentation unchanged
- No secondary „Läuft jetzt“ split when multiple live
- Next matches listed below live overview (live IDs excluded — no duplicate cards)
- Cards remain read-only (score/clock/phase/status) — no helper controls
- Prognosis overlay still gated on real play (no fake live before start)
- Helper: `selectLiveMatches` in `match-center.ts`

## Automated

Fixture checks via `scripts/release-7-1-1/multi-field-layout-regression.mjs` (live-2 / live-3 views). Source wiring asserted in `helper-multi-field-checks.ts`.

## Owner browser still needed

2–3 simultaneous live matches on Preview; equal typography/scores/clocks/logos; phone/tablet/desktop; no productive match starts in this freigabe.
