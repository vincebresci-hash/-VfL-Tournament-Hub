# Release 7.1.1 Hotfix – Testbericht

Exact HEAD: `51a6ebca73d4cac5c1bf3407c0c5aaf6c7e1d432`  
Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Immutable Preview: https://vf-l-tournament-3x7h4raqi-briefscan-s-projects.vercel.app  

| Prüfung | Ergebnis |
|---|---|
| Read-only Inventar U9/U10 (Public REST) | PASS (`u9-u10-inventory-readonly.json`) |
| PDF-Layout Unit | PASS |
| Bambini Workflow Unit | PASS |
| Bambini Priority-2 Unit | PASS |
| Bambini Owner-Workflow | **PASS** |
| Bambini E2E (CI Playwright) | **PASS** |
| PDF-Matrix 14 Fälle | **PASS** (nach Bild-Integration) |
| Admin-Fidelity U8 / U9 / U10 / U13 / U15 | PASS (2 / 2 / 3 / 3 / 2) |
| PDF Owner Admin-Exporte 6/6 | **PASS** |
| Round-Robin secondary@standings Fix | PASS |
| Sponsor-Cup Image Unit | **PASS** |
| Registry-Kategorien inkl. `sponsor-cup` | PASS |
| Turnierbilder technische Visuals (lokal) | PASS (`artifacts/tournament-images/screens/`) |
| Unauthenticated Preview `.webp` HEAD | **BLOCKED** (Vercel SSO → HTML 200; Auth nicht deaktiviert) |
| Turnierbilder Owner visuell | **OWNER-PENDING** |
| CI Type/Lint/Build + Node CL | **PASS** [run 47909036674](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47909036674) |
| Disposable PG17 | **PASS** (gleiche CL-Workflow) |
| Inbox SQL | **PASS** [run 47909036935](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47909036935) |
| Playwright E2E Desktop/Mobile + Bambini | **PASS** [run 47909036862](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47909036862) |
| Vercel Preview Deploy | **PASS** `dpl_7EnCFRWoigrLjgFY1Fc5rwobd5qE` @ `51a6ebc` |
| Applications / Sponsoren SQL | BLOCKED (RLS) |
| E2E volle Live-Steuerung | NOT RUN (Seed); Priority-2 Units PASS |

## U9/U10 Fidelity (kurz)

- U9: `competition_format=null`, layout `groups` via Topology (**nicht** Alter), **2 Seiten** — Owner **PASS**.
- U10: CL Top16 / 3 Felder, **3 Seiten** — Owner **PASS**.
- U8/U13/U15 Owner **PASS**.

## Turnierbilder (kurz)

Slug-Override für 6 Sponsor-Cups; Prod `image_url` bleibt `/ksk-u*`; keine Migration. Details: `TURNIERBILDER-ABNAHME.md`.
