# Release 7.1.1 – ABNAHME

## Verdict

**RELEASE 7.1.1 – TECHNISCHER GO – BEREIT ZUR VISUELLEN OWNER-ABNAHME**

- PDF-Owner-Gate: **PASS** (U15 exakt 2 A4-Seiten)
- Mobile Chromium: **PASS** (0 Overflow)
- Spieluhr: **PASS** (Tick + Pause)
- CI-verified tip: `9f35610` **grün**
- WebKit: **BLOCKED** (dokumentiert)

Draft PR #150 bleibt Draft. **Kein** Merge · **keine** Prod-Freigabe ohne ausdrückliche Freigabe · **STOP**.

PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150

## Phase matrix

| Phase | Status | Notes |
|---|---|---|
| A PDF pagination | **PASS** | Owner U15 = 2; keine Zwischenseite |
| B PDF sponsors + matrix | **PASS** | Hauptsponsor größer; 4 Partner in einer Reihe |
| C Live header ~380×125 | **PASS** | ~380×119 Desktop |
| D Mobile viewports | **PASS (Chromium)** | WebKit **BLOCKED** |
| E Clock / runtime | **PASS** | Tick + Pause freeze |
| F Regression / CI | **PASS** @ `9f35610` | e2e inkl. |
| G Docs evidence | **PASS** | Owner PASS-PDF archiviert |
| H Checklist | **PASS** | WebKit als BLOCKED geführt |

## Constraints kept
No merge, no prod deploy/migration/test data, Normannia OOS, no 7.2/7.3, never commit `Release-7-0.3/prod-*`.
