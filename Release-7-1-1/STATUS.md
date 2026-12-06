# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**CI-verified tip:** `9f35610` (tsc/build/CL, PG17, Inbox, e2e, Vercel **grün**)  
**PDF-Owner-Gate:** **PASS** (`artifacts/owner-u15-admin-export-2pages-PASS.pdf`, Count=2)  
**TECHNISCHER GO:** **JA** — bereit zur visuellen Owner-Abnahme  

## PDF
Owner-Reexport bestanden; Paginierung beibehalten (`packPrimaryPage`).

## Mobile / Spieluhr
- Chromium Overflow: **0**
- Clock tick + Pause freeze: **PASS**
- WebKit: **BLOCKED** (explizit, kein silent PASS)

## Grenzen
Kein Merge · kein Prod ohne ausdrückliche Freigabe
