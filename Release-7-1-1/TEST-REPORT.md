# Release 7.1.1 – TEST-REPORT

## P0 Mobile + clock (this follow-up)

| Suite | Result | Notes |
|---|---|---|
| `test:live-mobile-711` | **PASS** | Real `/live/[publicId]` fixture; Chromium 12 viewports; **0 overflows** |
| `test:live-clock-711` / tick | **PASS** | Tick + pause freeze + multi-field; use `localhost` |
| WebKit live matrix | **BLOCKED** | Playwright WebKit binary missing |
| `test:release7-1-1` | **PASS** | Incl. side-by-side grid contract |
| `test:release7-1-time` | **PASS** | |
| `test:release7-1-live` | **PASS** | |
| `tsc --noEmit` | **PASS** | |
| eslint (touched TS/TSX) | **PASS** | |
| `test:pdf-matrix-711` | **NOT RE-RUN** | PDF code untouched in mobile follow-up; prior U15=2 PASS retained |
| Playwright e2e / Inbox / PG | **CI** | Draft PR #150 |

## Overflow root cause (one-liner)
Dual mobile/desktop `LiveMatchCard` layouts plus missing `min-w-0` on the live main column forced content wider than the viewport; former `html{overflow-x:hidden}` clipped VS/cards instead of fixing layout.

## Clock evidence
- `artifacts/screens/live-clock-tick-report.json` — running ticked, pause frozen
- `artifacts/screens/live-clock-report.json` — multi-field states, last-minute warn, no auto-finish

## Flakes
None disabled.
