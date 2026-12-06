# Release 7.1 – Technisches GO / NO-GO

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
Phase: G–L (Smart Result / Live Quali / Live-Center / KO / Polish / Abnahme)

## Verdikt

| Aktion | Votum |
|--------|-------|
| **Draft PR + Owner Preview** (UI-Smoke, keine mutierenden 7.1-DB-Tests gegen Preview) | **GO (technisch)** nach CI-Grün Final HEAD |
| **Merge nach `main`** | **NO-GO** ohne ausdrückliche Owner-Freigabe |
| **Produktive Migration** (`ogopebvpojuvheimzged`, 5× `20261206…` inkl. Result-Reset) | **NO-GO** ohne ausdrückliche Owner-Freigabe |
| **Produktions-Deploy** | **PRODUKTIONS-NO-GO** ohne ausdrückliche Owner-Freigabe |

## Begründung GO (Draft / Owner Preview)

- Unit/Contract-Suiten 7.1 + CL-Sim (**52** Spiele, Top-16, 3 Helfer) grün.
- **Echte PostgreSQL-Runtime** auf disposable PG17: alle vier 7.1-Migrationen angewendet (Gesamt 85), RLS/Grants, Token-Lebenszyklus, Field-Scope, Interim≠Official, Completed-Lock, Reopen ohne Auto-Reactivate, Message-Isolation, Schedule-CAS — **PASS** (`npm run test:release7-1-pg`, 130/130 inkl. Bestand).
- **Echte Concurrency**: zwei Sessions Score/Finish/Revoke — **PASS**.
- Playwright-E2E-Suite 7.1 (Desktop/Tablet/Mobile) inkl. Seed in GHA verdrahtet; Artefakte unter `e2e/screenshots/release-7-1/`.
- Preview: SSO; mutierende 7.1-Tests **nicht** gegen Preview/Prod — Owner-Abnahme Runtime über isolierte CI.

## Begründung NO-GO (Merge / Prod)

1. Keine Owner-Freigabe für Merge / Prod-Migration / Prod-Deploy.
2. 7.1-Schema liegt **nicht** auf `ogopebvpojuvheimzged` (bewusst).
3. Vercel Preview teilt voraussichtlich Prod-Supabase → kein Schema-Apply und keine mutierenden 7.1-Tests dort.
4. ~~Finaler CI-Grün-Status~~ → **erledigt auf `262d305`** (Draft bleibt Draft; G–L + E2E-Selektor-Hotfix).

## Bedingungen für spätere Freigabeempfehlung

1. ~~Draft PR #149 CI grün~~ → **PASS** auf `262d305` (CL static, PG17 inkl. 7.1, E2E inkl. 7.0/7.1, Inbox SQL, Vercel).
   - E2E: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47635143028 · https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47635147069
   - CL/PG17: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47635143078 · https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47635147077
   - Inbox SQL: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47635147068
   - Vercel Preview: https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/9CXWRFk1tZ8UWksnTAsBBF5gunYj
2. Owner Preview (SSO) nur lesend / ohne 7.1-Mutation, sofern Preview=Prod-DB.
3. Schriftliche Owner-Freigabe: Merge → separat Prod-Migration → separat Prod-Deploy.
4. Rollback bereit laut `MIGRATION-ROLLBACK.md`.

## Empfohlener Text

> **Technisches Votum Release 7.1 (A–L): TECHNISCHER GO für Draft/Owner Preview nach CI-Grün auf `262d305`. PRODUKTIONS-NO-GO für Merge, Prod-Migration und Prod-Deploy ohne Owner-Freigabe.** G–L Fachlogik + Unit/CL-Sim-Reset-Baseline PASS; Result-Reset-Migration nur lokal/CI. Preview ≈ Prod-DB — keine mutierenden 7.1-Tests dort.
