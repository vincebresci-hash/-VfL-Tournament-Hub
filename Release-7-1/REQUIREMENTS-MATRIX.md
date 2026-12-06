# Release 7.1 – Requirements Matrix (Final Owner Acceptance)

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
Draft PR: [#149](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/149)  
Final HEAD: `6279c2a` (Inventar ab `106f89c` + Smart Match Control Gaps) · CI Exact HEAD **PASS**  
Prod-Basis: 7.0.5 · Preview ≈ Prod-DB → **keine** mutierenden Preview-Tests · **keine** Prod-Migration

## Legende

| Status | Bedeutung |
|--------|-----------|
| DONE | Fachlich/technisch abgedeckt |
| PARTIAL | Vorhanden, Restlücke gezielt schließen |
| MISSING | Neu zu bauen |
| BLOCKED | Wartet auf Freigabe / Prod / Owner |

---

## Phase A–L + P1–P9 (Preserve)

| ID | Description | Status | Notes |
|----|-------------|--------|-------|
| A–F | Control HQ, Helper, Zeit, Konflikte, Messages | DONE | Suites halten |
| G1–G5 | Result Reset / Admin-Board | DONE | + kompakte Scores 48–64px (`w-14`) |
| H1–H5 | Live Qualification | DONE | zentral |
| I1–I5 | Live-Center Nav/Cards/Progress/Schedule/Messages | DONE | + Kickoff-Label-Fix |
| J1–J2 | KO + Meine Mannschaft | DONE | Label-Fix VF 1 |
| K1–K4 | UI Polish / Responsive | DONE | + 320/430 Viewports verdrahtet |
| L1–L5 | Abnahme / Sim / Screens | PARTIAL | Offline 52 PASS; PG-52 nicht gelaufen |
| P1–P9 | Owner Acceptance Polish | DONE | CI Exact HEAD nach Push |

---

## Consolidated Smart Match Control (Inventar vs Brief)

| ID | Brief | Existing | Status vor Gap-Close | Status nach Gap-Close | Tests |
|----|-------|----------|----------------------|-----------------------|-------|
| SMC1 | Kompakte Ergebniszeile Scores 48–64px nebeneinander | `TournamentResultsBoard` `w-14` | PARTIAL | DONE | E2E Result-Reset |
| SMC2 | Schnellsteuerung oberhalb Ergebnisse (Progress + Feldkarten) | nur Control HQ Seite | MISSING | DONE | `control-hq-checks`, UI |
| SMC3 | Live-Steuerung in Ergebnisse+Schnellsteuerung (Start/Pause/Resume/Interim/Finish) | nur Helper RPCs | MISSING | DONE | admin RPCs + Actions |
| SMC4 | Eine Status-Wahrheit; kein Auto-Finish durch Uhr | `status` + `paused_at` | DONE | DONE | Helper/Admin |
| SMC5 | Nächstes startbares Spiel / kein Auto-Start | chronologisch upcoming | PARTIAL | DONE | `next-startable` |
| SMC6 | Max. 1 aktives Spiel/Feld inkl. Pause; Admin+Helper atomar | fehlte in `helper_start_match` | MISSING | DONE | Migration `…124000` |
| SMC7 | Live-Center Zustände 5.1–5.8; Kickoff-Label Fix | `match-center` + P5 | PARTIAL | DONE | `upcomingMatchesFromLabel` |
| SMC8 | Vollständiger Spielplan / Favoriten / Quali / KO / Bambini | A–L + P | DONE | DONE | bestehende Suites |
| SMC9 | Migration UX zentral | P1 | DONE | DONE | Hint-Konstante |
| SMC10 | Reset Security + Concurrency | G + P7 | DONE | DONE | PG 163/163 |
| SMC11 | Mobile First 320–1920 inkl. 320/430, Touch 44px | P8 ohne 320/430 | PARTIAL | DONE | Capture VIEWPORTS |
| SMC12 | Szenarien 1–50 / 52-Sim / Screens / Regression / Report | L + P7–P9 | PARTIAL | PARTIAL | Offline 52; PG-52 BLOCKED/nicht gelaufen |

## Zentrale Module (keine Duplikate)

| Thema | Quelle | Consumer |
|-------|--------|----------|
| HQ-Modell / Progress | `control-hq-model.ts`, `tournament-progress.ts` | Control HQ, Schnellsteuerung, Live |
| Next-Startable | `next-startable-match.ts` | Schnellsteuerung, Results-Zeilen |
| Admin Live RPCs | `admin_*` + `assert_field_has_no_other_live_match` | Results, Schnellsteuerung |
| Helper Live RPCs | `helper_*` (gepatcht) | Helper-Feld |
| Interim ≠ Official | `live-score-display.ts` | Live, Helper, HQ |
| Upcoming Kickoff Label | `upcomingMatchesFromLabel` | LivePageView |
| Migration Hint | `MIGRATION_UNAVAILABLE_HINT` | alle gated Actions |

## Migrations-Policy

| Migration | Status |
|-----------|--------|
| `20261206120000`–`123000` | DONE lokal/CI |
| `20261206124000` Admin Live + Field Lock | DONE lokal/CI — **nie** Preview/Prod ohne Freigabe |

## Produktionsregeln

- Draft PR #149 bleibt Draft  
- Kein Merge / Prod-Migration / Prod-Deploy ohne Owner-Freigabe  
- Keine mutierenden Tests gegen Preview/Prod  
- Keine 7.2 / 7.3  
- Keine Normannia/Club-Identity  
