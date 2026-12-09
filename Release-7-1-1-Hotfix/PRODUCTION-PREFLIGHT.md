# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-09 · kein Merge · kein Prod-Deploy

## Verdict

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Exact HEAD: _(wird nach erfolgreichem Push/CI und immutable Preview gepinnt)_  
Preview: _(immutable Deployment nach CI)_  
Vorheriger Pin: `6cbaf4437bcb4086fad1606922b65d7dea5abb45` · `dpl_EE5ZAsJdptgZSHaNUpjg7wXVgfJp`

## Dieser Stand (Delta)

- **P0** öffentliche Spielplan-Prognose: keine erfundenen „Prognose ≈ now“ vor Turnierbeginn (`PUBLIC-SCHEDULE-PROGNOSIS-P0.md`)
- **Partner-/Sponsoren-Audit** lesend abgeschlossen (`PARTNER-SPONSOR-REGRESSION.md`) – 14 Partner, 109 Zuordnungen, 13/14 Logos HTTP 200; JAKO 403 OPEN
- Keine Partner-/Logo-/Zuordnungs-Mutationen · keine Spielzeit-Mutationen · keine neue Migration

## CI

- Lokale Checks: `time-predictions-checks`, `match-center-checks`, `release-7-1-1-checks`, `partner-management-checks`, `tournament-partners-public-checks` → PASS
- Full CI (E2E / Inbox / CL) + immutable Preview: nach Push auf PR #151

## Migrationen

`…160000` / `…190000` / `…200000` applied, unverändert. Keine neue Migration.

## Freigabegrenzen

Kein Merge · kein Produktionsdeployment · keine weiteren produktiven Migrationen · Owner-Abnahme abwarten.
