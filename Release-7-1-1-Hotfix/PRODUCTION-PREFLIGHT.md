# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-09 · kein Merge · kein Prod-Deploy

## Verdict

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Exact HEAD: `d81e3c504eba5f1a3a04eb1f69811b249c2ab2fb`  
Preview: https://vf-l-tournament-85sokssnn-briefscan-s-projects.vercel.app  
Deployment: `dpl_DzBbBTRHa5gE3YUUoUx65ft1Ur5M` · READY

## Dieser Stand (Delta)

- **P0** öffentliche Spielplan-Prognose: keine erfundenen „Prognose ≈ now“ vor Turnierbeginn (`PUBLIC-SCHEDULE-PROGNOSIS-P0.md`)
- **Partner-/Sponsoren-Audit** lesend abgeschlossen (`PARTNER-SPONSOR-REGRESSION.md`) – 14 Partner, 109 Zuordnungen, 13/14 Logos HTTP 200; JAKO 403 / KSK-Weiß-auf-Weiß OPEN
- Keine Partner-/Logo-/Zuordnungs-Mutationen · keine Spielzeit-Mutationen · keine neue Migration

## CI (Exact HEAD `d81e3c5`)

- Type check / lint / build / Node CL: **PASS**
- Disposable PostgreSQL 17: **PASS**
- Inbox SQL: **PASS**
- E2E: **PASS** (beide Runs)
- Vercel Preview: **PASS** · immutable URL oben

## Migrationen

`…160000` / `…190000` / `…200000` applied, unverändert. Keine neue Migration.

## Freigabegrenzen

Kein Merge · kein Produktionsdeployment · keine weiteren produktiven Migrationen · Owner-Abnahme abwarten.
