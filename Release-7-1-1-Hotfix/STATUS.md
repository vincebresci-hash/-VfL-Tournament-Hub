# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact Acceptance Code HEAD:** _(nach Push/CI pin)_  
**PR HEAD:** _(nach Push)_  
**Feature-Freeze:** aktiv

## Gesamtstatus

**TECHNISCHER TEIL-GO – OWNER-FREIGABEN AUSSTEHEND** (U8-Daten · Multi-Field Migration · Browser)

## Migrationsstand (Remote `ogopebvpojuvheimzged`)

| Migration | Status |
|---|---|
| `…160000` / `…190000` / `…200000` | applied |
| `20261210150000_helper_multi_field_access` | **local only · NOT on remote** |

## Erledigt (dieser Stand)

- U14 KO-Datumskorrektur (8 Zeilen) erhalten · `U14-SCHEDULE-DATA-CORRECTION.md`
- U8 Nachmittag RCA + Korrekturvorschlag · `U8-SCHEDULE-ORDER-REGRESSION.md`
- Systemweite Audit · `SYSTEMWIDE-SCHEDULE-DATA-AUDIT.md`
- Multi-Field Helper Code + Security Docs + Prepared Migration · `MULTI-FIELD-HELPER-ACCESS.md` / `MULTI-FIELD-HELPER-SECURITY.md`

## Noch offen

- Owner-Freigabe U8 KO `scheduled_at` (4 IDs)
- Owner-Freigabe Remote-Apply Multi-Field Migration
- Owner-Browser-Abnahme
- Kein Merge / kein Prod-Deploy
