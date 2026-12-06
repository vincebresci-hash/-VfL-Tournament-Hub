# Release 7.1.1 – ABNAHME

## Verdict

**NO-GO** — Owner Admin-PDF U15 = 3 Seiten (isolierte Gesamttabelle). Vorheriger TECHNISCHER GO widerrufen.

Exact HEAD vor Fix: `5d198ed` · Draft PR #150 · Kein Merge · keine Prod-Freigabe.

## Phase matrix

| Phase | Status | Notes |
|---|---|---|
| A PDF pagination | **FAIL → Fix in Arbeit** | Owner-Export 3 Seiten; Ursache isolierte Tabelle; `packPrimaryPage` + Partner-Grid |
| B PDF sponsors + matrix | **FAIL bis Owner-Reexport** | Agent-Matrix/Fidelity nach Fix 2 Seiten; Owner-Abnahme ausstehend |
| C Live header ~380×125 | **PENDING re-verify** | Nicht anfassen außer Regression |
| D Mobile viewports | **FAIL (Owner)** | Horizontaler Overflow / VS-Clipping auf `/live/[publicId]` |
| E Clock / runtime | **PENDING** | Weiter prüfen |
| F Regression | **PENDING** | Nach PDF+Mobile erneut |
| G Docs evidence | **IN PROGRESS** | Owner-PDF archiviert; Abnahme ehrlich auf FAIL |
| H Checklist | **FAIL** | U15≠2 im Owner-Export |

## Constraints kept
No merge, no prod deploy/migration/test data, no schedule regen, no sponsor assignment changes, Normannia OOS, no 7.2/7.3.
