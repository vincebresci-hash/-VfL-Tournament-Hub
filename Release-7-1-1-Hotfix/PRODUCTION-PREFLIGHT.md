# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-09 · kein Merge · kein Prod-Deploy

## Verdict

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Exact HEAD: `e1db7db76444b7593a5ae6ccef8ba50068fd842b`  
Preview: https://vf-l-tournament-9a1kqj8ki-briefscan-s-projects.vercel.app  
Deployment: `CxnaqRqKZ9UViVxo12koRtRfXDd7` · READY

## Dieser Stand (Delta)

- **P0** öffentliche Spielplan-Prognose: keine erfundenen „Prognose ≈ now“ vor Turnierbeginn
- **Partner-/Sponsoren-Audit** + Logo-Display-Fix: JAKO → offizielles CDN (nur Anzeige), KSK → Same-Origin-Spiegel des Originals + scoped Well
- Keine produktiven `partners.logo_url`-Writes · keine Storage-Bucket-Änderungen · keine Spielzeit-Mutationen · keine neue Migration
- Dauerhafte JAKO-DB-URL: siehe `JAKO-LOGO-URL-VORSCHLAG.md` (Owner-Freigabe)

## CI (Exact HEAD `e1db7db`)

- Type check / lint / build / Node CL: **PASS**
- Disposable PostgreSQL 17: **PASS**
- Inbox SQL: **PASS**
- E2E: **PASS** (PR + Push)
- Vercel Preview: **PASS** · immutable URL oben

## Migrationen

`…160000` / `…190000` / `…200000` applied, unverändert. Keine neue Migration.

## Freigabegrenzen

Kein Merge · kein Produktionsdeployment · keine weiteren produktiven Migrationen · Owner-Abnahme abwarten.
