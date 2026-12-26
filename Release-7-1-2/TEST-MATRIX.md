# Test Matrix – Release 7.1.2 (outline)

## Layers

| Layer | Scope | Env |
|---|---|---|
| Pure unit (`*-checks.ts`) | Readiness, quality, optimizer neighborhoods, substitute patch | Local CI |
| Component/smoke | Admin nav, overview, panels render | Local / Preview (read) |
| E2E | Deep-link to Control HQ; preview confirm UX | Isolated / freigegebene env only |
| Regression | 7.1.1 control, Bambini PDF, live mobile, helper contracts | Existing suites must stay green |

## Module coverage (planned)

| Module | Must prove |
|---|---|
| A | Sidebar + dashboard link visible with permissions; hidden without; HQ unchanged |
| B | critical → blocked; incomplete → unknown; no false ready |
| C | Hard constraints never broken in accepted preview; Bambini pair move; CL pairings frozen; conflict abort on stale version |
| D | Score monotonic with injected violations; null on unknown |
| E | Slot patch without regen when safe; escalate when group size breaks; republish surfaces consistent |

## Forbidden in automated tests

- Real recipient emails
- Prod score/start/reset mutations
- Publishing secret helper URLs in CI logs

## Phase 0

No new automated tests required beyond docs; matrix is planning only.
