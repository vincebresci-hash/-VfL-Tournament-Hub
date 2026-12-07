# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD (letzter dokumentierter Commit): siehe `git rev-parse HEAD`

## Fortschritt

| Phase | Status |
|---|---|
| A Bestandsaufnahme / Root-Cause | PASS (ROOT-CAUSE.md, INVENTORY.md) |
| B Bambini-Workflow verdrahtet | PASS code; E2E NOT RUN |
| C–E PDF 4 Modi + U15 secondary@standings | PASS planner + synthetische Matrix |
| F–H Matrix / Fidelity / Visuell | PARTIAL (Matrix PASS; U8/U13/U15 Fidelity PASS; Owner NOT RUN) |
| I Regression / Sicherheit | PARTIAL (Scoring-Guards EXISTENCE; tsc PASS; E2E NOT RUN) |
| J CI | NOT RUN |
| K Abschluss / GO-Gate | NOT RUN — **kein TECHNISCHER GO** |

## Constraints

Kein Prod-Merge/Deploy ohne neue Owner-Freigabe. Keine produktiven Datenänderungen. Keine neuen Migrationen in diesem Stand.
