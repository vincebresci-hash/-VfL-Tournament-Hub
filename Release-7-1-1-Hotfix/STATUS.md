# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact Acceptance Code HEAD:** `d958891a464ae9af9bdfa031911ff524922e274f` (CI green)  
**PR HEAD:** `cd6e009` (docs pin of Exact HEAD)  
**Immutable Preview:** https://vf-l-tournament-949y88bc2-briefscan-s-projects.vercel.app  
**Branch Preview Alias:** https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  
**Vercel Deployment:** `Hnw7qfgTDkVWV6PEGJWRkRS349NX` · READY  
**Feature-Freeze:** aktiv

## Gesamtstatus

**TECHNISCHER TEIL-GO – OWNER-FREIGABEN AUSSTEHEND** (U8-Daten · Multi-Field Migration · Browser)

## CI Exact HEAD `d958891`

| Check | Ergebnis |
|---|---|
| Typecheck/lint/build/CL | PASS ([48568553924](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48568553924)) |
| Disposable PostgreSQL 17 | PASS (same) |
| Inbox SQL | PASS ([48568553760](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48568553760)) |
| E2E | PASS ([48568554050](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48568554050) / [48568542361](https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/48568542361)) |
| Vercel | READY `Hnw7qfgTDkVWV6PEGJWRkRS349NX` |

## Migrationsstand (Remote `ogopebvpojuvheimzged`)

| Migration | Status |
|---|---|
| `…160000` / `…190000` / `…200000` | applied |
| `20261210150000_helper_multi_field_access` | **local/CI only · NOT on remote** |

## Erledigt

- U14 KO-Datumskorrektur (8) erhalten
- U8 Nachmittag RCA + Korrekturvorschlag (keine Mutation)
- Systemweite Audit (25 Turniere)
- Multi-Field Helper Code + Prepared Migration (kein Remote-Apply)

## Offen / STOP

- Owner-Freigabe U8 KO `scheduled_at` (4 IDs)
- Owner-Freigabe Remote-Apply Multi-Field
- Owner-Browser-Abnahme
- Kein Merge / kein Prod-Deploy
