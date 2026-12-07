# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD: `51a6ebca73d4cac5c1bf3407c0c5aaf6c7e1d432`  
Immutable Preview: https://vf-l-tournament-3x7h4raqi-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_7EnCFRWoigrLjgFY1Fc5rwobd5qE` (Commit `51a6ebc`, Ready)  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app

## Fortschritt

| Phase | Status |
|---|---|
| 1 PDF + Bambini Owner-Abnahme dokumentiert | **PASS** (Owner) |
| 2 Drei Turnierbilder integriert (WebP + Slug-Map) | **PASS** |
| 3 Visuelle Prüfung / Screenshots | PASS technisch (lokal Prod-Build) · Preview SSO · Owner **OWNER-PENDING** |
| 4 PDF-Matrix 14/14 + Regressionsschutz | **PASS** |
| 5 CI + immutable Preview | **PASS** am `51a6ebc` |
| 6–8 Preflight + Abschlussbericht | **PASS** |

| Historie | Status |
|---|---|
| A Bestandsaufnahme / Root-Cause | PASS |
| B Bambini-Workflow | PASS (Unit + Priority-2 + Playwright CI + Owner) |
| C–E PDF 4 Modi | PASS |
| F–H Matrix / Fidelity | PASS |
| I Regression / Sicherheit | PASS |
| J CI | **PASS** Type/Lint/Build · PG17 · Inbox · E2E · Vercel |
| K Abschluss / GO-Gate | **TECHNISCHER GO – TURNIERBILDER-OWNER-ABNAHME AUSSTEHEND** |

## Constraints

Kein Prod-Merge/Deploy ohne neue Owner-Freigabe. Keine produktiven Datenänderungen. Kein Start Release 7.1.2.
