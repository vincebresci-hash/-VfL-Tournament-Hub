# Release 7.1 – Technisches GO / NO-GO

Stand: 2026-12-06  
Branch: `feat/release-7-1-smart-tournament-control`  
Phase: G–L + Result-Reset Runtime-Gap geschlossen  
PR: #149 (bleibt **Draft**)

## Verdikt

| Aktion | Votum |
|--------|-------|
| **Draft PR + Owner Preview** (UI-Smoke, keine mutierenden 7.1-DB-Tests gegen Preview) | **TECHNISCHER GO** nach CI-Grün Final HEAD `929573e` |
| **Merge nach `main`** | **NO-GO** ohne ausdrückliche Owner-Freigabe |
| **Produktive Migration** (`ogopebvpojuvheimzged`, 5× `20261206…` inkl. Result-Reset) | **NO-GO** ohne ausdrückliche Owner-Freigabe |
| **Produktions-Deploy** | **PRODUKTIONS-NO-GO** ohne ausdrückliche Owner-Freigabe |

## Begründung GO (Draft / Owner Preview)

- Unit/Contract-Suiten 7.1 + CL-Sim (**52** Spiele, Top-16, 3 Helfer) grün.
- **Echte PostgreSQL-Runtime** auf disposable PG17: 7.1-Migrationen angewendet, RLS/Grants, Token-Lebenszyklus, Field-Scope, Interim≠Official, Completed-Lock, Reopen ohne Auto-Reactivate, Message-Isolation, Schedule-CAS — **PASS**.
- **Result-Reset Runtime (Gap geschlossen):** `release_7_1_result_reset.sql` vergleicht **BEFORE vs AFTER** (Ergebnisse, Status, Standings, KO-Slots, actual play times; Paarungen + scheduled times erhalten). Permissions, Completed-Lock, Confirm-Flag — **PASS**.
- **Echte Concurrency:** Score/Finish/Revoke **plus concurrent single-match Reset** (ein Winner, Stale `row_version`) — **PASS**.
- Playwright: Control-Suite + **Result-Reset E2E** (Korrektur, Einzel-/Voll-Reset, Confirm-Dialoge) gegen lokalen Supabase-Stack in GHA.
- Preview: SSO; mutierende 7.1-Tests **nicht** gegen Preview/Prod — Owner-Abnahme Runtime über isolierte CI.

## Begründung NO-GO (Merge / Prod)

1. Keine Owner-Freigabe für Merge / Prod-Migration / Prod-Deploy.
2. 7.1-Schema liegt **nicht** auf `ogopebvpojuvheimzged` (bewusst).
3. Vercel Preview teilt voraussichtlich Prod-Supabase → kein Schema-Apply und keine mutierenden 7.1-Tests dort.
4. Draft PR #149 bleibt Draft — **kein Freigeben** für Produktion.

## Contract vs. Runtime (kurz)

| Schicht | Inhalt | Status |
|---------|--------|--------|
| Contract | `test:release7-1-result-reset` Plan/Migration/Actions | PASS |
| PG Runtime | BEFORE/AFTER Werte + Permissions + Completed + KO | PASS (lokal 153/153 inkl. Bestand) |
| Concurrency | concurrent Reset | PASS |
| E2E | Korrektur / Einzel / Voll / Dialoge | verdrahtet in GHA |

## Bedingungen für spätere Freigabeempfehlung

1. ~~Draft PR #149 CI grün~~ → **PASS** auf `929573e` (CL static, PG17 inkl. Result-Reset Runtime, E2E inkl. Result-Reset, Inbox SQL, Vercel).
   - E2E: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47638693872 · https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47638690367
   - CL/PG17: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47638693857 · https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47638690091
   - Inbox SQL: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47638693856
   - Vercel Preview: https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/G3gQB7UKFwpTgJCViSHxxEZ42Ht3
2. Owner Preview (SSO) nur lesend / ohne 7.1-Mutation, sofern Preview=Prod-DB.
3. Schriftliche Owner-Freigabe: Merge → separat Prod-Migration → separat Prod-Deploy.
4. Rollback bereit laut `MIGRATION-ROLLBACK.md`.

## Empfohlener Text

> **Technisches Votum Release 7.1 (A–L + Result-Reset Runtime): TECHNISCHER GO für Draft/Owner Preview nach CI-Grün auf `929573e`. PRODUKTIONS-NO-GO für Merge, Prod-Migration und Prod-Deploy ohne Owner-Freigabe.** Result-Reset ist nicht mehr nur Contract/RPC-Existenz: disposable PG vergleicht echte Werte BEFORE/AFTER; Playwright deckt Korrektur + Einzel-/Voll-Reset inkl. Confirm-Dialoge ab. Preview ≈ Prod-DB — keine mutierenden 7.1-Tests dort. Draft bleibt Draft.
