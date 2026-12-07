# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD: *(nach Push aktualisieren)*  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  
Immutable Preview: *(nach Vercel-Deploy aktualisieren)*

## Fortschritt

| Phase | Status |
|---|---|
| 1 PDF + Bambini Owner-Abnahme dokumentiert | **PASS** (Owner) |
| 2 Drei Turnierbilder integriert (WebP + Slug-Map) | **PASS** |
| 3 Visuelle Prüfung / Screenshots | PASS lokal · Preview nach Deploy · Owner **OWNER-PENDING** |
| 4 PDF-Matrix 14/14 + Regressionsschutz | **PASS** |
| 5 CI + immutable Preview | **PENDING** Push |
| 6–8 Preflight + Abschlussbericht | **PASS** Docs · GO-Gate unten |

| Historie | Status |
|---|---|
| A Bestandsaufnahme / Root-Cause | PASS |
| B Bambini-Workflow | PASS (Unit + Priority-2 + Playwright CI + Owner) |
| C–E PDF 4 Modi | PASS |
| F–H Matrix / Fidelity | PASS |
| I Regression / Sicherheit | PASS |
| J CI (vorheriger Stand `1272c7e`) | PASS · neuer Stand nach Bild-Push ausstehend |
| K Abschluss / GO-Gate | **TECHNISCHER GO – TURNIERBILDER-OWNER-ABNAHME AUSSTEHEND** |

## Constraints

Kein Prod-Merge/Deploy ohne neue Owner-Freigabe. Keine produktiven Datenänderungen. Kein Start Release 7.1.2.
