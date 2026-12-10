# Multi-Field Helper UI Regression

Stand: 2026-12-10 · PR #151

## Implemented

| Mode | Behavior |
|---|---|
| 1 field | Legacy `/helper/feld/{id}` only (overview redirects away) |
| ≥2 fields | Exchange/session → `/helper/uebersicht` with responsive card grid |
| Detail | `/helper/feld/{id}` keeps full `HelperFieldBoard` + switcher (incl. Übersicht) |
| Overview cards | Embed full boards (`chrome=overview-card`); validity + tournament progress once centrally |
| Switch | Plain links — no re-exchange, no session extend, no match mutation |
| Admin | Multi-select + select-all/clear + 1/6/12/24h + one QR/link (prior) |

Grid: 1 col phone · 2 tablet · 2–4 desktop by field count.

## Owner browser still needed

Simultaneous live clocks/scores on 2/3/4 fields, overlapping grants, Samsung/Chrome/Edge, light/dark, screenshots 1/2/3-field (no productive test tokens created without freigabe).
