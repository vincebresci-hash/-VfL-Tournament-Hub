# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
**Feature-Freeze:** aktiv

## Gesamtstatus

**NO-GO – FEHLER NOCH VORHANDEN** → fix pushed; **Owner-Re-Abnahme ausstehend** (technischer Fix landed; await CI + Exact HEAD pin after green)

P0 multi-field helper: root cause fixed in app (see `MULTI-FIELD-HELPER-OWNER-REGRESSION.md`).  
Await CI green + Owner browser re-acceptance before TECHNISCHER GO.

## Productive freigaben (unverändert)

| Item | Status |
|---|---|
| U8 KO 4/4 kickoff correction | **PASS** |
| Migration `20261210150000` remote tip | **PASS** (unchanged; no new migration) |
| U14 correction preserved | **PASS** |
| Multi-field Helper UI (Owner) | **FIX LANDED** · re-acceptance pending |

## Migrationsstand (Remote `ogopebvpojuvheimzged`)

| Tip | Status |
|---|---|
| `20261210150000_helper_multi_field_access` | **applied** · no correction migration needed |

## Offen

- CI green on fix commit → pin Exact Acceptance HEAD / Preview / Deploy  
- Owner-Browser-Abnahme multi-field 2/3  
- Kein Merge / kein Prod-Deploy
