# Release 7.1.1 – TEST-REPORT

## Unit / Contract

| Suite | Result | Notes |
|---|---|---|
| `test:release7-1-1` | **PASS** | Clock reuse, progress categories, sponsor/PDF source contracts |
| `test:release7-1-all` (inkl. 7.1.1) | **PASS** | HQ, live scoring, helper, time, conflicts, messages, CL-sim, reset, qualification, next-startable, 7.1.1 |
| `test:release7-1-time` | **PASS** | Authoritative countdown unchanged |
| `test:release7-design` | **PASS** | Regression |

## E2E / Isolated DB

| Suite | Result | Notes |
|---|---|---|
| `release-7-1-control.spec` | **NOT RUN** (this agent) | Covered by CI on push; no local Docker/isolated DB started here |
| `release-7-1-result-reset.spec` | **NOT RUN** (this agent) | Same – CI |
| Public live clock visual E2E | **NOT RUN** | Would need live match fixtures; no mutating Preview/Prod tests |

## CI wiring
- `.github/workflows/release-7-e2e.yml` → `npm run test:release7-1-1`
- `.github/workflows/champions-league-tests.yml` → `npm run test:release7-1-1`

## Migrations
**None.**

## Honesty
No invented PASS for visual multi-viewport matrix or PDF generate+visual matrix in this run — see VISUAL-ABNAHME / PDF-ABNAHME.
