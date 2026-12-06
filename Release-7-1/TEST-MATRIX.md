# Release 7.1 – Testmatrix

Stand: 2026-12-06 (Final Polish & Runtime Validation)  
Final HEAD: `aeae243`

## Ebenen

| Ebene | Tooling | Status |
|-------|---------|--------|
| Contract/Unit | `test:release7-1-*` inkl. `next-startable` | **PASS** |
| PG/RLS Runtime | `test:release7-1-pg` | **PASS 170/170** |
| Empty-Field Lock | Concurrency F/G + Migration `…125000` | **PASS** |
| Admin Live Migration | `20261206124000_*` + `…125000` | Runtime PASS |
| Playwright DTM | Control + Result-Reset + Schnellsteuerung/Favoriten | **CI / lokal** |
| Screenshots 320–1920 | `capture-screens.mjs` | 360–1920 vorhanden; **320/430 Capture BLOCKED** (Chromium Install) |
| Offline Sim 52 | `test:release7-1-cl-sim` | **PASS** |
| Integriert PG-52 | `release-7-1-pg-52-sim.mjs` | **PASS** Run A / Reset / Run B |

## Concurrency (unabhängige PG-Sessions)

| Case | Status |
|------|--------|
| Concurrent scoring / finish / revoke | PASS |
| Full-reset vs helper (5 Ops × 2 Orderings) | PASS |
| Empty-field dual helper start | PASS |
| Empty-field admin+helper start | PASS |
| Parallel starts different fields | PASS |

## Isolierung

- Playwright: nur localhost  
- Disposable PG17: `127.0.0.1`  
- **Keine** mutierenden Tests gegen Prod oder Vercel Preview  
