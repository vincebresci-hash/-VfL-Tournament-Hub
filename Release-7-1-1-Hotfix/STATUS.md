# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact HEAD:** *(wird nach grünem CI gepinnt)*  
**Immutable Preview:** *(nach Vercel-Deploy)*  
**Feature-Freeze:** aktiv

## Gesamtstatus

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

Owner-Abnahmekorrekturen geliefert:
- Temporäre QR/Link-Abrufbarkeit 30 Minuten (AES-GCM HttpOnly Admin-Cookie, kein DB-Klartext)
- Mobile Feldbezeichnung auf dunklem Helfer-Header erzwungen hell
- Weitere-Spiele-Layout (Uhr inkl. „Uhr“, Logos/Namen/VS)

Session-Bind (`…190000`) und Extra-Time (`…200000`) bleiben applied; **keine neue produktive Migration**.

## Migrationsstand (shared DB `ogopebvpojuvheimzged`)

| Migration | Status |
|---|---|
| `20261208160000` Reset | applied (unverändert) |
| `20261208190000` Session-Bind | applied (unverändert) |
| `20261208200000` Extra-Time | applied (unverändert) |

## Noch offen

- Owner-Browser-Abnahme (QR 30-Min-Reload, Kontrast, Weitere Spiele, Verlängerung/Zugang)
- Kein Merge / kein Prod-Deploy ohne finale Owner-Abnahme
