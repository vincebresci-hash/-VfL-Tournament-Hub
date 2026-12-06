# Release 7.1.1 – ABNAHME

## Verdict

**PDF-Owner-Gate: PASS.** Mobile/Clock agentseitig bestanden (Chromium). WebKit **BLOCKED**.  
**TECHNISCHER GO** erst nach CI-Grün auf Exact HEAD dieses Docs-Standes — danach Owner-Augen auf Preview.  
**Kein** Merge · **keine** Prod-Freigabe ohne ausdrückliche Freigabe.

Draft PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150

## Phase matrix

| Phase | Status | Notes |
|---|---|---|
| A PDF pagination | **PASS** | Owner U15 = 2 Seiten; keine Zwischenseite; Paginierung beibehalten |
| B PDF sponsors + matrix | **PASS** | Hauptsponsor größer; 4 Partner in einer Reihe; Matrix/Fidelity |
| C Live header ~380×125 | **PASS** | Desktop ~380×119 gemessen |
| D Mobile viewports | **PASS (Chromium)** | 0 Overflow; WebKit **BLOCKED** |
| E Clock / runtime | **PASS** | Tick + Pause freeze; keine Prod-Mutation |
| F Regression / CI | **PENDING tip** | tsc/PG/Inbox grün; e2e auf tip abwarten |
| G Docs evidence | **PASS** | PDF-Owner-Gate dokumentiert |
| H Checklist | **PASS (PDF)** | Mobile WebKit offen als BLOCKED |

## Constraints kept
No merge, no prod deploy/migration/test data, Normannia OOS, no 7.2/7.3, never commit `Release-7-0.3/prod-*`.
