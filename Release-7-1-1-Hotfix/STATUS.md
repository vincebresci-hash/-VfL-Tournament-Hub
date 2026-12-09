# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact Acceptance Code HEAD:** `f38ce1098395e45042e138716c9861ffd5dd9ca2`  
**PR HEAD:** `f38ce1098395e45042e138716c9861ffd5dd9ca2`  
**Immutable Preview:** https://vf-l-tournament-11renor66-briefscan-s-projects.vercel.app  
**Vercel Deployment:** `9dL4CRVG9DzduCW8RfqQYPnoccAp` · READY  
**Feature-Freeze:** aktiv

## Gesamtstatus

**TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

## CI Exact HEAD `f38ce10`

| Check | Run | Ergebnis |
|---|---|---|
| Typecheck/lint/build/CL | [48336340508](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48336340508) | PASS |
| Disposable PostgreSQL 17 | same | PASS |
| Inbox SQL | [48336340485](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48336340485) | PASS |
| E2E | [48336340399](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48336340399) / [48336318452](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48336318452) | PASS |
| Vercel | `9dL4CRVG9DzduCW8RfqQYPnoccAp` | READY |

## Migrationsstand

| Migration | Status |
|---|---|
| `…160000` / `…190000` / `…200000` | applied (unverändert) |

## Noch offen

- Owner-Browser-Abnahme (U14 Live/Helfer Reihenfolge Liga→KO)
- Optionale U14-KO-Datums-Korrektur nur mit separater Freigabe (`U14-SCHEDULE-ORDER-REGRESSION.md`)
- Kein Merge / kein Prod-Deploy
