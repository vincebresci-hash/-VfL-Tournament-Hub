# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact HEAD:** `e1db7db76444b7593a5ae6ccef8ba50068fd842b`  
**Immutable Preview:** https://vf-l-tournament-9a1kqj8ki-briefscan-s-projects.vercel.app  
**Vercel Deployment:** `CxnaqRqKZ9UViVxo12koRtRfXDd7` · READY  
**Feature-Freeze:** aktiv

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

P0 öffentliche Prognosezeiten behoben; Partner-/Sponsoren-Audit inkl. JAKO/KSK Display-Fix (ohne DB-/Storage-Mutation).

## CI Exact HEAD `e1db7db`

| Check | Run | Ergebnis |
|---|---|---|
| Typecheck/lint/build/CL | [48331081084](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48331081084) | PASS |
| Disposable PostgreSQL 17 | same | PASS |
| Inbox SQL | [48331080555](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48331080555) | PASS |
| E2E | [48331080624](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48331080624) / [48331063003](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48331063003) | PASS |
| Vercel | `CxnaqRqKZ9UViVxo12koRtRfXDd7` | READY |

## Migrationsstand

| Migration | Status |
|---|---|
| `…160000` / `…190000` / `…200000` | applied (unverändert) |

## Noch offen

- Owner-Browser-Abnahme (Live-Prognose, Partnerlogos nach Remap)
- Dauerhafte JAKO-DB-URL nur nach Freigabe (`JAKO-LOGO-URL-VORSCHLAG.md`)
- Kein Merge / kein Prod-Deploy
