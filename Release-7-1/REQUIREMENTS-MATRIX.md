# Release 7.1 – Requirements Matrix (Final Polish & Runtime Validation)

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
Draft PR: [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149)  
Final HEAD: `9741464` · CI Exact HEAD **PASS** · lokale PG **170/170 PASS**  
Prod-Basis: 7.0.5 · Preview ≈ Prod-DB → keine mutierenden Preview-Tests

## Phase A–L + P1–P9

| ID | Status |
|----|--------|
| A–L + P1–P9 + SMC1–SMC11 | **DONE** (preserved) |
| SMC6 Empty-Field | **DONE** (`…125000`) |
| SMC12 PG-52 | **DONE** (integriert) |

## Final Polish Phases 1–8

| Phase | Status | Nachweis |
|-------|--------|----------|
| 1 Meine Mannschaft | DONE | Logos/Star/Touch |
| 2 Live-Priorität | DONE | Order + SPIEL PAUSIERT |
| 3 Schnellsteuerung | DONE | Home\|Score\|Away |
| 4 Visual 320–1920 | DONE | Capture + Spot-Check |
| 5 PG + Concurrency | DONE | 170/170 |
| 6 PG-52 A/Reset/B | DONE | `release-7-1-pg-52-sim.mjs` |
| 7 Playwright | DONE | CI Exact HEAD |
| 8 Docs + GO | DONE | TECHNISCHER GO |

## Migrations (lokal/CI only)

`20261206120000` … `20261206125000` — **nie** Preview/Prod ohne Freigabe.

## Produktionsregeln

Draft #149 bleibt Draft · PRODUKTIONS-NO-GO · keine 7.2/7.3 · keine Normannia.
