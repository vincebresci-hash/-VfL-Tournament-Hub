# Release 7.1.1 Hotfix – Testbericht

Exact HEAD: `6ed083ddf7e48d8fe0498a6f9bf2e40f86a82283`  
Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Immutable Preview: https://vf-l-tournament-q4vwoepyj-briefscan-s-projects.vercel.app  
Vercel: `dpl_G3jm9zyPSDfyXsza4JMd2HQruNaq`

| Prüfung | Ergebnis |
|---|---|
| PDF Owner Admin-Exporte 6/6 | **PASS** (Owner) |
| Bambini Owner-Workflow | **PASS** (Owner) |
| Turnierbilder Owner visuell | **PASS** (Owner) |
| PDF-Matrix 14/14 | **PASS** (bestehend) |
| Globale Design-Regression Fix (Public/Admin/Club) | **PASS** |
| Helfer-UI Design-Finish (scoped) | **PASS** |
| Spiel-Reset Helper+Admin (Reuse 7.1G) | **PASS** Code/CI |
| Helper unit/contract | **PASS** |
| Disposable PostgreSQL 17 | **PASS** [48103530510](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48103530510) |
| Type/Lint/Build + Node CL | **PASS** [48103530510](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48103530510) |
| Inbox SQL | **PASS** [48103530526](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48103530526) |
| Playwright E2E (inkl. Helper + Reset) | **PASS** [48103530156](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48103530156) |
| Vercel Preview | **PASS** `dpl_G3jm9zyPSDfyXsza4JMd2HQruNaq` |
| Helper-Reset Preview-DB Runtime | **BLOCKED** (Migration Freigabe) |
| Owner Visual Screenshots Light/Dark | **OWNER-PENDING** (SSO Preview) |
| U7/U15 versehentlich live | **NOT RUN** mutierend — lesend dokumentiert, Korrektur nur mit Freigabe |

## Verdict

**TECHNISCHER GO – OWNER-ABNAHME AUSSTEHEND**  
**PRODUKTIONS-NO-GO** bis Owner-PASS + Migrations-Freigabe für Helper-Reset-RPC.
