# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  

**Exact Acceptance Code HEAD:** _(nach CI grün – siehe Abschluss-Pin)_  
**Feature-Freeze:** aktiv

## Gesamtstatus

**TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND** (Pending CI-Pin dieses Stands)

## Delta dieses Stands

- **U14 Spielreihenfolge:** Ursache = KO-`scheduled_at` am 2026-10-27 statt Turniertag 2026-12-27 + zeitbasierte Next-Sortierung. Code: Phase→Zeit zentral (`U14-SCHEDULE-ORDER-REGRESSION.md`). Keine produktive Datenmutation; Datenkorrektur-Vorschlag dokumentiert.
- Partnerlogo Display-Remaps (JAKO/KSK) erhalten.
- Temp-Scripts entfernt: `_readonly-inspect-jako-ksk.mjs`, `_capture-partner-after.mjs`.

## Migrationsstand

| Migration | Status |
|---|---|
| `…160000` / `…190000` / `…200000` | applied (unverändert) |

## Noch offen

- Owner-Browser-Abnahme (U14 Live/Helfer Reihenfolge, Partner, Prognose)
- Optionale U14-KO-Datums-Korrektur nur mit separater Freigabe
- Kein Merge / kein Prod-Deploy
