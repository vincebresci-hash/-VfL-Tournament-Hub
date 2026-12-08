# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact HEAD:** *(nach Push dieses Stands in ABNAHME gepinnt)*  
**Feature-Freeze:** aktiv

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – BLOCKED – ZUSÄTZLICHE MIGRATIONSFREIGABE ERFORDERLICH**

Blocker: Formale Verlängerung (Extra-Time Period) – App gated; Apply von  
`PREPARED-20261208200000_helper_extra_time_period.sql` **nicht** freigegeben.  
Session-Bind `20261208190000` auf shared DB: **applied** (siehe `SESSION-BIND-MIGRATION-APPLY.md`).  
Gesamtturnierfortschritt: **PASS** (Code).  
Isolierte PG17: **205/205 PASS**.

## Migrationsstand (shared DB `ogopebvpojuvheimzged`)

| Migration | Status |
|---|---|
| `20261208160000` Reset | **applied** (nicht erneut) |
| `20261208190000` Session-Bind | **applied** (bedingte Freigabe) |
| `PREPARED-…200000` Extra-Time | **PREPARED ONLY** – Apply **BLOCKED** |

## Constraints

Kein Merge · kein Prod-Deploy · kein Extra-Time Apply · kein U7/U15-Reset · kein 7.1.2.
