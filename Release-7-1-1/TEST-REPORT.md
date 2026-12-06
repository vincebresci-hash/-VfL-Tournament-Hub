# Release 7.1.1 – TEST-REPORT

## PDF-Owner-Gate
| Suite | Result | Notes |
|---|---|---|
| Owner Admin-Reexport U15 | **PASS** | Exakt 2 Seiten; `artifacts/owner-u15-admin-export-2pages-PASS.pdf` |
| `test:pdf-layout` | **PASS** | Planner + print contracts |
| `test:pdf-matrix-711` | **PASS** (prior + retained) | U15 = 2; pagination unchanged |
| `test:pdf-u15-fidelity-711` | **PASS** (prior) | Admin-fidelity Chromium print |

## Mobile + clock
| Suite | Result | Notes |
|---|---|---|
| `test:live-mobile-711` | **PASS** | Real `/live/[publicId]`; Chromium 12 viewports; **0 overflows** |
| `test:live-clock-711` / tick | **PASS** | Tick + pause freeze; `live-clock-tick-report.json` |
| WebKit live matrix | **BLOCKED** | Playwright WebKit binary missing / install pending |
| `test:release7-1-1` | **PASS** | |
| `test:release7-1-time` | **PASS** (prior) | |
| `test:release7-1-live` | **PASS** (prior) | |
| `tsc --noEmit` | **PASS** | |

## CI (Draft PR #150)
Tracked on Exact HEAD after docs push — tsc/build/CL, PG17, Inbox, e2e, Vercel.

## Flakes
None disabled.
