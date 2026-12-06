# Release 7.1.1 – TEST-REPORT

## Local (this agent run)

| Suite | Result | Notes |
|---|---|---|
| `tsc` / `next build` | **PASS** | Next.js 16.4.6 build OK |
| eslint (touched files) | **PASS** | SchedulePdfDocument, pdf-layout, sponsors, checks |
| `test:pdf-layout` | **PASS** | U15 plan = 2 pages; matrix bands; print CSS contracts |
| `test:pdf-matrix-711` | **PASS** | Real Chromium PDFs + pdf.js page renders + anti-orphan |
| `test:viewports-711` | **PASS** | Sponsor 376×119; 0 overflows |
| `test:release7-1-all` | **PASS** | HQ, live scoring, helper, time, conflicts, messages, CL-sim, reset, qualification, next-startable, 7.1.1 |
| `test:release7-1-pg` | **NOT RUN** | Needs disposable PG (CI covers) |
| Playwright e2e / Release 7.0 E2E | **NOT RUN locally** | CI on push |
| Inbox SQL | **NOT RUN locally** | CI on push |

## Phase E – clock / runtime (isolated)
| Check | Result |
|---|---|
| Same countdown source admin/helper/public | **PASS** (`computeMatchCountdown` reuse contract) |
| Pause freezes remaining | **PASS** unit |
| 00:00 no auto-finish | **PASS** source contract |
| Score flash rules | **PASS** |
| Bambini no public scores | **PASS** CL-sim |
| Perf (no full-page/sec) | **PASS** (local clock tick only) |
| Security unchanged | **PASS** (no migration/RLS) |

## CI (pre-push Exact HEAD was `21e5ef9`)
All checks SUCCESS on Draft PR #150 before this Nachbesserungs-commit. Post-push CI must re-verify new Exact HEAD.

## Flakes
None disabled.
