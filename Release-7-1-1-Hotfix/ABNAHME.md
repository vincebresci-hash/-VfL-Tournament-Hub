# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – TURNIERBILDER-OWNER-ABNAHME AUSSTEHEND**

Exact HEAD: `a7d0304a553308e87ce3f85d04596612beb4ff79`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Immutable Preview (SHA): https://vf-l-tournament-hdh4iloa2-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_4fRrbc4wFTGCMESLLR1HjzS1YTmz` · Commit `a7d0304` · Ready  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  
(Vercel SSO kann Preview schützen — Auth nicht deaktiviert.)

## Owner-Abnahmen

| Thema | Status |
|---|---|
| Admin-PDF Exporte 6/6 | **PASS** |
| Bambini-Workflow (wählen → Vorschau → Übernehmen → Speichern) | **PASS** |
| Visuelle Abnahme drei neue Turnierbilder | **OWNER-PENDING** |

## Direkte Owner-Testlinks

Basis (immutable): `https://vf-l-tournament-hdh4iloa2-briefscan-s-projects.vercel.app`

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

## Gate-Checkliste

| # | Voraussetzung | Status |
|---|---|---|
| 1 | Bambini-Workflow Owner | **PASS** |
| 2 | Bambini ohne Wertung (technisch) | PASS (Priority-2) |
| 3–6 | PDF-Konzepte 4 Modi | PASS |
| 7 | Klein/mittel/groß je Modus | PASS (14 Matrix) |
| 8 | Turniere inventarisiert | PASS Public REST; Applications/Sponsoren BLOCKED |
| 9 | U9/U10/U15 Owner PDF | **PASS** |
| 10 | U13 = 3 Seiten Owner | **PASS** |
| 11 | Referenzkonfigurationen | PASS Matrix + Fidelity |
| 12 | Keine Regression U8/U13/U15 PDF | PASS |
| 13 | Drei Turnierbilder integriert | PASS (technisch) |
| 14 | Bestehende Turnierbilder geschützt | PASS |
| 15 | Vollständige CI am HEAD `a7d0304` | **PASS** |
| 16 | Immutable Preview | **PASS** (`hdh4iloa2`, Deploy enthält `a7d0304`) |
| 17 | Produktions-Preflight | PASS (`PRODUCTION-PREFLIGHT.md`) |
| 18 | Visuelle Turnierbilder Owner | **OWNER-PENDING** |

Kein Merge / kein Prod-Deploy / keine Prod-Migration / keine Änderung bestehender Turnierdaten / kein Start 7.1.2 ohne separate Owner-Freigabe.
