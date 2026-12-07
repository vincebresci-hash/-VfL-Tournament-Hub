# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  

**Exact HEAD:** `26d1f7a5333aefe89b0c7fb9787a9ad96b47ac93`  
**Feature-Commit:** `d0ca75b0f68e529275ed08f33802a5e5288407db`

**Owner Preview-Abnahme:** **PASS** (PDF + Mobile) — GitHub-Gegenprüfung bestätigt  
**Produktions-Preflight:** **GO – BEREIT ZUR AUSDRÜCKLICHEN PRODUKTIONSENTSCHEIDUNG**  
→ siehe `PRODUCTION-PREFLIGHT-7.1.1.md`

**Vor Apply zusätzlich:** frischer logischer Dump + Wiederherstellbarkeitsprüfung (PITR=false; physisches Backup 05:01 MEZ).

**Merge / Prod-Migration / Prod-Deploy:** **NO-GO** ohne ausdrückliche Owner-Freigabe.  
**U13-Korrektur:** nicht Bestandteil dieser Freigabe.  
**Release 7.1.2:** gestoppt.

## CI Exact HEAD

| Gate | Status |
|---|---|
| Type/Lint/Build/CL | **PASS** |
| Disposable PG17 (170/170, 90 Migrationen) | **PASS** |
| Inbox SQL (7.1.1 apply + Roster 12) | **PASS** |
| E2E | **PASS** |
| Vercel Preview | **PASS** |

## Migrationen

Pending auf Prod (Dry-Run):  
1. `20261207120000_…display_name…`  
2. `20261207121000_…bambini…`  

Keine Anwendung ohne Freigabe. Preview ≈ Prod-DB.

## Backup

Neuestes physisches Pro-Backup: `2486821465` @ `2026-12-07T04:01:29.728Z` · PITR=false.

## U13-Korrektur

Dokumentiert in `U13-KORREKTURVORSCHLAG.md` — **keine** Auto-Änderung.

## Grenzen

Kein Merge · kein Prod · kein 7.1.2 · STOP nach Preflight-GO bis Owner-Produktionsfreigabe.
