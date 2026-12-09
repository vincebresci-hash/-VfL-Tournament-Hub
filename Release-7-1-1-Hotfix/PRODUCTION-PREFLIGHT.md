# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-09 · kein Merge · kein Prod-Deploy

## Verdict

**TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Exact Acceptance Code HEAD: `f38ce1098395e45042e138716c9861ffd5dd9ca2`  
Preview: https://vf-l-tournament-11renor66-briefscan-s-projects.vercel.app  
Deployment: `9dL4CRVG9DzduCW8RfqQYPnoccAp` · READY

## Dieser Stand (Delta)

- U14: Anzeige Liga→KO über zentrale Phasen-Sortierung; KO-`scheduled_at`-Datum 2026-10-27 vs Turniertag 2026-12-27 dokumentiert, **nicht** mutiert
- Partnerlogo Display-Remaps erhalten; JAKO-DB-URL unverändert
- Temp-Scripts `_readonly-inspect-jako-ksk.mjs` / `_capture-partner-after.mjs` entfernt
- Keine neue Migration · keine Spielplan-Neugenerierung · keine Paarungs-/Zeit-Writes

## CI (Exact HEAD `f38ce10`)

- Type check / lint / build / Node CL: **PASS**
- Disposable PostgreSQL 17: **PASS**
- Inbox SQL: **PASS**
- E2E: **PASS** (PR + Push)
- Vercel Preview: **PASS**

## Migrationen

`20261208160000` / `20261208190000` / `20261208200000` applied, unverändert.

## Freigabegrenzen

Kein Merge · kein Prod-Deploy · keine weitere Migration · keine produktiven Daten-/Storage-Logo-Writes · Owner-Abnahme abwarten.
