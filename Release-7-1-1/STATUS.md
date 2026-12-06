# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Exact HEAD:** (nach Docs-Commit tip)  
**PDF-Owner-Gate:** **PASS** (U15 exakt 2 A4-Seiten)  
**TECHNISCHER GO:** nach grünem CI auf Exact HEAD + dokumentierter Mobile/Clock-Lage

## PDF
Owner-Reexport bestanden: 11 Teilnehmer, 22 Liga + Gesamttabelle Seite 1; 8 Endrunde + KO-Baum + 4 Partner Seite 2. Paginierung beibehalten.

## Mobile / Spieluhr
- Chromium Overflow: **0** (320–1920 + landscape)
- Clock tick + Pause freeze: **PASS** (agent browser)
- WebKit: **BLOCKED** (Playwright WebKit install Versuch / sonst dokumentiert)

## Grenzen
Kein Merge · kein Prod ohne ausdrückliche Freigabe
