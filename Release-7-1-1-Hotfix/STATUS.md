# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact HEAD:** `3f0324e9d292014f01c5f1042adc667c07713477`  
**Immutable Preview:** https://vf-l-tournament-1bju5et1v-briefscan-s-projects.vercel.app  
**Vercel Deployment:** `dpl_AuVP7gPkyfKFuLxVwUwyChaP1JUb` · READY  
**Feature-Freeze:** aktiv

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – BLOCKED – ZUSÄTZLICHE MIGRATIONSFREIGABE ERFORDERLICH**

Blocker: Formale Verlängerung – Prepared `PREPARED-20261208200000_helper_extra_time_period.sql` **nicht** applied.  
Session-Bind `20261208190000`: **applied** · Gesamtturnierfortschritt: **PASS** · CI Exact HEAD: **PASS**.

## CI Exact HEAD `3f0324e`

| Check | Run | Ergebnis |
|---|---|---|
| Typecheck/lint/build/CL | [48160093487](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48160093487) | PASS |
| Disposable PostgreSQL 17 | same | PASS |
| Inbox SQL | [48160093606](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48160093606) | PASS |
| E2E | [48160093497](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48160093497) | PASS |
| Vercel | `dpl_AuVP7gPkyfKFuLxVwUwyChaP1JUb` | READY |

## Migrationsstand (shared DB)

| Migration | Status |
|---|---|
| `20261208160000` Reset | applied |
| `20261208190000` Session-Bind | **applied** |
| Prepared Extra-Time `…200000` | **PREPARED ONLY** |

## Constraints

Kein Merge · kein Prod-Deploy · kein Extra-Time Apply · kein U7/U15-Reset · kein 7.1.2.

**STOP – Extra-Time-Freigabe / finale Owner-Abnahme abwarten.**
