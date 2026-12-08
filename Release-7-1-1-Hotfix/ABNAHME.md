# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – TECHNISCHER NO-GO – P0 HELFER-ZUGANG**

Helfer-P0: siehe `HELPER-P0-ABNAHME.md`. Owner Desktop/Mobile FAIL (SSR Digest `333169255`). PDF/Bambini/Turnierbilder Owner-PASS bleiben erhalten; Produktionsfreigabe aufgehoben bis gültiger Helfer-Zugang im Browser nachgewiesen und Owner bestätigt.

Exact HEAD: `5aa1bc030267d3438769116c9591613b67258ba9`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Immutable Preview (SHA): https://vf-l-tournament-55q23z2tc-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_CZ9rBbzA9FL4pLZy77rVDuj3La4A` · Commit `5aa1bc0` · Preview Ready  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  
(Vercel SSO kann Preview schützen — Auth nicht deaktiviert.)

## Owner-Abnahmen

| Thema | Status |
|---|---|
| Admin-PDF Exporte 6/6 | **PASS** |
| Bambini-Workflow (wählen → Vorschau → Übernehmen → Speichern) | **PASS** |
| Visuelle Abnahme drei neue Turnierbilder (inkl. Vormittag/Nachmittag) | **PASS** |
| Helfer-P0 (technische Readiness + Fail-closed + branch-scoped Preview) | **TECHNISCHER GO** |
| Helfer-Workflow interaktiv (isoliertes Testturnier) | **OWNER-PENDING** |

## Direkte Owner-Testlinks

Basis (immutable Tip): `https://vf-l-tournament-55q23z2tc-briefscan-s-projects.vercel.app`

| Zweck | Pfad |
|---|---|
| Öffentliche Übersicht | `/turniere` |
| U7 Küchen Schuler vormittags | `/turniere/u7-kuechen-schuler-cup-vormittags` |
| U7 Küchen Schuler nachmittags | `/turniere/u7-kuechen-schuler-cup-nachmittags` |
| U8 Schulz vormittags | `/turniere/u8-elektro-service-schulz-cup-vormittags` |
| U8 Schulz nachmittags | `/turniere/u8-elektro-service-schulz-cup-nachmittags` |
| U9 Attinger vormittags | `/turniere/u9-attinger-cup-vormittags` |
| U9 Attinger nachmittags | `/turniere/u9-attinger-cup-nachmittags` |
| U15 KSK (Regression) | `/turniere/u15-kreissparkassen-next-generation-cup` |
| U9 Sommer (Regression) | `/turniere/u9-sommerspieltag-2027` |
| U9 PDF vormittags | `/admin/turniere/5ab1c30f-b7e8-4087-bd64-0b1ba6917960/spielplan/pdf` |
| U9 PDF nachmittags | `/admin/turniere/d56fa99c-6032-4af2-87e5-e1d24a206b56/spielplan/pdf` |
| U8 PDF | `/admin/turniere/64711cf5-f026-43a5-bd8c-d4b9cbe88e8d/spielplan/pdf` |
| U10 PDF | `/admin/turniere/308f82ec-7443-4979-9736-162ce2bf2007/spielplan/pdf` |
| U13 PDF | `/admin/turniere/23050efa-5b9a-442b-bd73-5210c696beb4/spielplan/pdf` |
| U15 PDF | `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/spielplan/pdf` |
| Bambini | Admin → Wettbewerbsmodus Bambini → Vorschau → Übernehmen · Live ohne Scores |
| Helfer-P0 | Admin → Steuerung → Helfer-Zugänge · **nur isoliertes Testturnier** |

## Gate-Checkliste

| # | Voraussetzung | Status |
|---|---|---|
| 1 | Bambini-Workflow Owner | **PASS** |
| 2 | Bambini ohne Wertung (technisch) | PASS (Priority-2) |
| 3–6 | PDF-Konzepte 4 Modi | PASS |
| 7 | Klein/mittel/groß je Modus | PASS (14 Matrix) |
| 8 | Turniere inventarisiert | PASS |
| 9 | U9/U10/U15 Owner PDF | **PASS** |
| 10 | U13 = 3 Seiten Owner | **PASS** |
| 11 | Referenzkonfigurationen | PASS Matrix + Fidelity |
| 12 | Keine Regression U8/U13/U15 PDF | PASS |
| 13 | Drei Turnierbilder integriert | **PASS** |
| 14 | Bestehende Turnierbilder geschützt | PASS |
| 15 | CI am HEAD `5aa1bc0` | **PASS** (Node/Inbox/PG/Vercel/E2E inkl. Helfer) |
| 16 | Immutable Preview | **PASS** (`dpl_CZ9rBbzA9FL4pLZy77rVDuj3La4A`, Commit `5aa1bc0`) |
| 17 | Produktions-Preflight | **PASS** (Stand vor Helfer-P0; unverändert gültig bis Owner-Helfer) |
| 18 | Visuelle Turnierbilder Owner | **PASS** |
| 19 | PR #151 mergeable | Draft · MERGEABLE (kein Merge) |
| 20 | Helfer branch-scoped SERVICE_ROLE | **PASS** |
| 21 | Helfer Exchange-Readiness Preview | **PASS** (App-401, nicht 503) |
| 22 | Helfer Owner interaktiv | **OWNER-PENDING** |

Kein Merge / kein Prod-Deploy / keine Prod-Migration / keine Änderung bestehender Turnierdaten / kein Start 7.1.2 ohne ausdrückliche Produktionsfreigabe.
