# Release 7.1.1 – ABNAHME

## Verdict

**RELEASE 7.1.1 – BEREIT ZUR PRODUKTIONSFREIGABE**

Owner Preview-Abnahme **PASS**. Produktions-Preflight **PASS** (`PRODUCTION-PREFLIGHT-7.1.1.md`).

Draft PR #150 bleibt Draft. **Kein** Merge · **keine** Prod-Migration · **kein** Prod-Deploy ohne ausdrückliche Owner-Freigabe. **STOP.** Kein Start 7.1.2.

## Exact HEAD / Preview

| Feld | Wert |
|------|------|
| Exact HEAD | `26d1f7a5333aefe89b0c7fb9787a9ad96b47ac93` |
| Feature HEAD | `d0ca75b0f68e529275ed08f33802a5e5288407db` |
| Immutable Preview (tip) | https://vf-l-tournament-l7bklsiyn-briefscan-s-projects.vercel.app |
| Feature Preview (PDF-Fix) | https://vf-l-tournament-nbfbjwqyc-briefscan-s-projects.vercel.app |
| CI | **PASS** am Exact HEAD |

## Owner-Abnahme

| Thema | Status |
|---|---|
| PDF | **PASS** |
| Mobile | **PASS** |
| Teilnehmer-P0 | **PASS** |
| Mannschaftsnamen speichern | **BLOCKED** bis Migration (erwartet) |
| Bambini speichern | **BLOCKED** bis Migration (erwartet) |

## Verbleibend bis Produktionsausführung

1. Ausdrückliche Owner-Freigabe Merge + Migration + Deploy  
2. Post-Deploy-Smoke (Namen set/reset/reload; Bambini; keine Regression)  
3. U13-Korrektur nur mit separater Freigabe  

## Constraints

No merge, no prod migration, no prod deploy, no restore, no schedule regen, no 7.1.2+.
