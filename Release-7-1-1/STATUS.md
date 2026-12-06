# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150 (KEEP DRAFT)  
**Exact HEAD:** pending commit after P0 mobile abnahme evidence  
**Verdict:** **P0 MOBILE FIX BESTANDEN – TECHNISCHER GO – BEREIT ZUR VISUELLEN OWNER-ABNAHME**  
**STOP:** kein Merge · keine Prod-Freigabe · keine Migration

## P0 Mobile (Owner screenshots ground truth)
- **Root cause:** Dual `sm:hidden` stack + `sm:grid` desktop layouts + main column missing `min-w-0`; `html{overflow-x:hidden}` clipped overflow (VS/cards cut off) instead of fixing layout.
- **Fix:** Single compact side-by-side grid `Heim | Score/Uhr | Gast` at all widths; page `min-w-0`; sponsor column `380px`; removed page-level overflow clip.
- **Evidence:** real `/live/[publicId]` fixture (`LIVE_ABNAHME_FIXTURE=1`) · Chromium viewport matrix 320–1920 + landscape · `scrollWidth <= clientWidth` · **0 overflows**
- **WebKit:** **BLOCKED** (Playwright WebKit binary missing) — not counted as Chromium PASS

## Clock (browser)
- Running clock ticks (`01:59` → `01:57`)
- Pause freezes (`10:15` unchanged)
- Multi-field live+pause present; last-minute warn observed; no auto-finish at 00:00
- Note: use `localhost` not `127.0.0.1` for Next 16 client hydration in local abnahme

## Sponsor (REAL live page)
- Desktop 1440: **380 × 119** (target ~380×125)
- Mobile 390: 358 × 117, in viewport

## PDF
- Agent matrix U15 (`cl-11-1-top8-u15`) = **2 pages** (prior PASS on branch; PDF code not re-touched in mobile follow-up)
- Owner Admin-Reexport on Preview: still required for visuelle Owner-Abnahme if not yet confirmed

## Grenzen
Kein Merge · kein Prod · keine produktiven Mutationen · `Release-7-0.3/prod-*` nicht committen
