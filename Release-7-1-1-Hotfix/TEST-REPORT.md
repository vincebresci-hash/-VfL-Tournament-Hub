# Release 7.1.1 Hotfix – Testbericht

Exact HEAD: `ed290af2b0700623bbe5f83454934e40cbd84398`  
Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Immutable Preview: https://vf-l-tournament-c9te2l1os-briefscan-s-projects.vercel.app  
Vercel: `dpl_2ExrScoyrR8B4aBGH4NgLGWhuETa`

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
| Disposable PostgreSQL 17 | **PASS** [48108083145](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48108083145) |
| Type/Lint/Build + Node CL | **PASS** [48108083145](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48108083145) |
| Inbox SQL | **PASS** [48108083309](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48108083309) |
| Playwright E2E (inkl. Helper + Reset) | **PASS** [48108083142](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48108083142) |
| Vercel Preview | **PASS** `dpl_2ExrScoyrR8B4aBGH4NgLGWhuETa` |
| Helper-Reset Preview-DB Runtime | **BLOCKED** (Migration Freigabe) |
| Owner Visual Screenshots Light/Dark | **OWNER-PENDING** (SSO Preview) |
| U7/U15 versehentlich live | **NOT RUN** mutierend — lesend dokumentiert, Korrektur nur mit Freigabe |

## Verdict

**TECHNISCHER GO – OWNER-ABNAHME AUSSTEHEND**  
**PRODUKTIONS-NO-GO** bis Owner-PASS + Migrations-Freigabe für Helper-Reset-RPC.
