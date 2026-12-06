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
| CI `e2e` workflow (7.0/7.1 Playwright + PDF QR) | **PASS** on Exact HEAD `3598132` | Isolated local Supabase in Actions; includes `test:release7-1-1` |
| Public live clock visual multi-viewport | **NOT RUN** | Owner Preview; no mutating fixtures |

## CI wiring
- `.github/workflows/release-7-e2e.yml` → `npm run test:release7-1-1`
- `.github/workflows/champions-league-tests.yml` → `npm run test:release7-1-1`

## Exact HEAD CI (2026-12-06)
- Type check / lint / build / Node CL: **PASS**
- Disposable PostgreSQL 17: **PASS**
- Local Supabase inbox SQL: **PASS**
- e2e: **PASS**
- Vercel Preview: **PASS**

## Migrations
**None.**

## Honesty
No invented PASS for visual multi-viewport matrix or PDF generate+visual matrix in this run — see VISUAL-ABNAHME / PDF-ABNAHME.
