# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact HEAD:** *(nach grünem CI)*  
**Immutable Preview:** *(nach Vercel)*  
**Feature-Freeze:** aktiv

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

KO-Owner-Prüfung umgesetzt (ohne neue Migration):
- Admin-Spielparameter: Verlängerungsdauer konfigurierbar (Default leer = direkt Elfmeter)
- Helfer: ET zuerst, dann Elfmeter; Pause bei 00:00 ausgeblendet
- Zuletzt beendet: offizielles Ergebnis inkl. n.E.; Bambini ohne Ergebnis

Siehe `KO-EXTRA-TIME-OWNER-CHECK.md`.

## Migrationsstand (shared DB `ogopebvpojuvheimzged`)

| Migration | Status |
|---|---|
| `20261208160000` Reset | applied (unverändert) |
| `20261208190000` Session-Bind | applied (unverändert) |
| `20261208200000` Extra-Time | applied (unverändert) |

## Noch offen

- Owner-Browser-Abnahme KO-Flow / Visuals
- Kein Merge / kein Prod-Deploy
