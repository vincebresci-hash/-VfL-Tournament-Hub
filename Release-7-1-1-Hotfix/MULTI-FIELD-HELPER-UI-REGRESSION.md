# Multi-Field Helper UI Regression

Stand: 2026-12-10 · PR #151 · Layout optimization (Owner visual finding)

## Implemented

| Mode | Behavior |
|---|---|
| 1 field | Legacy `/helper/feld/{id}` only (overview redirects away) — **unchanged** |
| ≥2 fields | Exchange/session → `/helper/uebersicht` with responsive card grid |
| Detail | `/helper/feld/{id}` keeps full `HelperFieldBoard` + switcher (incl. Übersicht) |
| Overview cards | Embed full boards (`chrome=overview-card`); validity + tournament progress once centrally |
| Switch | Plain links — no re-exchange, no session extend, no match mutation |
| Admin | Multi-select + select-all/clear + 1/6/12/24h + one QR/link (prior) |

## Layout (2026-12-10 Owner visual)

- Wider overview shells: `max-w-[90rem]` (2 fields) / `max-w-[100rem]` (3+)
- Equal columns: 2 → `md:grid-cols-2`; 3 → `lg:grid-cols-3`
- Overview cards **stack** `Weitere Spiele` + `Zuletzt beendet` **below** live controls (`data-helper-board-layout="overview-stack"`)
- `Weitere Spiele` compact + collapsible (`<details>`)
- Team/field names: `hyphens-none` + wrap without logo overlap; UpcomingRow logos above names, uniform `h-8 w-8`
- Standalone single-field board keeps `lg:grid-cols-2` side-by-side layout

## P0 Realtime (preserved)

Overview must mount **one** `LiveAutoRefresh` only. Per-card boards use `chrome="overview-card"` without their own Realtime channel. See `MULTI-FIELD-HELPER-OWNER-REGRESSION.md`.

## Automated layout fixture

`node scripts/release-7-1-1/multi-field-layout-regression.mjs`

Widths: 320 / 390 / 768 / 1024 / 1440 / 1920 / 2560 / 3440 · Light + Dark · long team + sponsor field names. Asserts: no horizontal overflow, no logo/text overlap, overview stacked, equal live grid markers.

Artifacts: `Release-7-1-1-Hotfix/artifacts/multi-field-layout/`

## Owner browser still needed

Final visual acceptance on Preview (2/3-field overview + public live equal cards). No productive match starts for this freigabe.
