# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact HEAD:** `80010f2f035baa2e1dd0b7480f16a15757e5fce6`  
**Immutable Preview:** https://vf-l-tournament-kei0og4jy-briefscan-s-projects.vercel.app  
**Vercel Deployment:** `dpl_BGGAAaAJosasrTCnP1HZsshEd2Fc` · READY  
**Feature-Freeze:** aktiv

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Session-Bind (`…190000`) und Extra-Time (`…200000`) sind auf shared DB applied und verifiziert.  
Technische Blocker aus Migrationen sind geschlossen.

## CI Exact HEAD `80010f2`

| Check | Run | Ergebnis |
|---|---|---|
| Typecheck/lint/build/CL | [48169690598](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48169690598) | PASS |
| Disposable PostgreSQL 17 | same | PASS |
| Inbox SQL | [48169690951](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48169690951) | PASS |
| E2E | [48169691468](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48169691468) | PASS |
| Vercel | `dpl_BGGAAaAJosasrTCnP1HZsshEd2Fc` | READY |

## Migrationsstand (shared DB `ogopebvpojuvheimzged`)

| Migration | Status |
|---|---|
| `20261208160000` Reset | applied |
| `20261208190000` Session-Bind | applied |
| `20261208200000` Extra-Time | applied |

## Noch offen

- Owner-Browser-Abnahme (Helper 12h Zugang, Verlängerung-Flow, visuell Light/Dark)
- Kein Merge / kein Prod-Deploy ohne finale Owner-Abnahme
