# Release 7.1.1 – VISUAL-ABNAHME

## Status
**TECHNISCHER GO** – bereit zur finalen mobilen Owner-Abnahme.  
PDF Owner **PASS**. Mobile Owner smartphone **OPEN** until Preview re-check.  
Feature fixture Chromium+Android: **0 overflow**. CI tip `78faa2f` green.

## Phase A findings
1. Preview is **SSO-gated** (`302` → `vercel.com/sso-api?url=…Preview…/live/U15`), **not** redirected to Production.
2. Production U15 live HTML still ships dual card layout: **42×** `flex flex-col gap-3 sm:hidden`.
3. Feature fixture HTML: **0×** `sm:hidden`, **37×** side-by-side `grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]`.
4. Share on Preview previously copied Production URLs → fixed via `rewriteShareUrlForCurrentHost` (canonical QR/email remain prod).

## Direct links
| Surface | URL |
|---|---|
| **Preview U15 live (use this)** | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d |
| Production U15 (old dual layout) | https://vf-l-tournament-hub.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d |
| Local fixture | `http://localhost:3000/live/71171171-7117-4111-8111-711711711711` (`LIVE_ABNAHME_FIXTURE=1`) |

## Viewport matrix (Exact feature code, fixture)
Report: `artifacts/screens/live-mobile-overflow-report.json`

| Engine | Result |
|---|---|
| Chromium 320–1920 + landscape | **0 overflow**, 12 pages |
| Android Chrome emulation (360/390/414) | **0 overflow**, 3 pages |
| WebKit | **BLOCKED** (browser binary missing) |

## Owner before (ground truth)
`artifacts/screens/owner-before-*` — VS clipped, stacked teams, huge gap (= Production dual layout).

## Checklist
- [x] Preview vs Prod URL analysis
- [x] Prod HTML layout markers confirmed
- [x] Share Preview→Prod trap fixed
- [x] Chromium + Android fixture overflow = 0
- [ ] Owner smartphone on **Preview** U15 link
- [ ] WebKit matrix
- [x] PDF Owner PASS retained
