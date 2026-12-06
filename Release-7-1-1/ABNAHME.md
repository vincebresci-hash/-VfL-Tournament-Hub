# Release 7.1.1 – ABNAHME

## Verdict

**RELEASE 7.1.1 – P0 MOBILE FIX BESTANDEN – TECHNISCHER GO – BEREIT ZUR VISUELLEN OWNER-ABNAHME**

Draft PR #150 bleibt Draft. **Kein** Merge · **keine** Prod-Freigabe · **STOP**.

## Phase matrix

| Phase | Status | Notes |
|---|---|---|
| A Reproduce + root cause | **PASS** | Dual mobile/desktop card layouts + missing `min-w-0`; overflow clipped by former `html{overflow-x:hidden}` |
| B Mobile match cards | **PASS** | Compact side-by-side Heim\|Score\|Gast; names wrap; dense non-featured |
| C Whole live page mobile | **PASS** | Header/sponsor/progress/nav/table min-w-0; sticky nav local scroll OK |
| D Viewport abnahme | **PASS (Chromium)** | 320–1920 + landscape on real `/live/[publicId]`; 0 overflows |
| D WebKit | **BLOCKED** | Playwright WebKit not installed |
| E Clock browser | **PASS** | Tick + pause freeze + multi-field; localhost hydration |
| F PDF protect | **PASS (agent)** | U15 matrix still 2 pages; PDF code not re-touched this follow-up |
| G CI | **PENDING Exact HEAD** | Push remaining abnahme evidence; prior tip checks green |
| H Docs | **PASS** | This file + STATUS/TEST-REPORT/VISUAL |
| I GO | **TECHNISCHER GO** | Owner visual eyes next; no prod |

## Constraints kept
No merge, no prod deploy/migration/test data, Normannia OOS, no 7.2/7.3, never commit `Release-7-0.3/prod-*`.
