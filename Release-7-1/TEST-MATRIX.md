# Release 7.1 – Testmatrix

Stand: 2026-12-06 (Final Owner Acceptance — Smart Match Control)

## Ebenen

| Ebene | Tooling | Status |
|-------|---------|--------|
| Contract/Unit | `test:release7-1-*` inkl. `next-startable` | **PASS** |
| PG/RLS Runtime | `test:release7-1-pg` | **PASS** lokal **163/163** (vorangegangener Lauf) |
| Admin Live Migration | `20261206124000_*` | contract in HQ-checks; Runtime mit PG nach Apply |
| Playwright DTM | Control + Result-Reset | **PASS (E2E CI)** auf vorherigem HEAD |
| Screenshots 320–1920 | `capture-screens.mjs` | 8 Viewports verdrahtet |
| Offline Sim 52 | `test:release7-1-cl-sim` | **PASS** |
| Integriert PG-52 | — | **nicht gelaufen** |

## Smart Match Control

| Case | Nachweis |
|------|----------|
| Next-Startable / Field busy / KO-Platzhalter | `test:release7-1-next-startable` |
| Admin+Helper Field Lock SQL | Migration `assert_field_has_no_other_live_match` |
| Live-Center Kickoff-Label | `upcomingMatchesFromLabel` in match-center-checks |
| Schnellsteuerung auf Results | control-hq-checks (static) |

## Isolierung

- Playwright: nur localhost  
- Disposable PG17: `127.0.0.1`  
- **Keine** mutierenden Tests gegen Prod oder Vercel Preview  
