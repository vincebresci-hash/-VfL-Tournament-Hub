# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD: `af754bc`  
Preview: https://vf-l-tournament-glv4p715c-briefscan-s-projects.vercel.app

## Fortschritt

| Phase | Status |
|---|---|
| A Bestandsaufnahme / Root-Cause | PASS |
| B Bambini-Workflow | PASS (Code + Unit + Playwright E2E) |
| C–E PDF 4 Modi + U15 secondary@standings | PASS planner/Matrix/Fidelity U8/U13/U15 |
| F–H Matrix / Fidelity / Visuell | PARTIAL (U9/U10 Owner-Konfig NOT RUN; Owner Reexport PENDING) |
| I Regression / Sicherheit | PASS CI Suite |
| J CI | PASS (Type/Lint/Build/PG/Inbox/E2E inkl. Bambini) |
| K Abschluss / GO-Gate | **TECHNISCHER NO-GO** — U9/U10 Admin-Fidelity + Owner-Abnahme offen |

## Constraints

Kein Prod-Merge/Deploy ohne neue Owner-Freigabe. Keine produktiven Datenänderungen. Keine neuen Migrationen in diesem Stand.
