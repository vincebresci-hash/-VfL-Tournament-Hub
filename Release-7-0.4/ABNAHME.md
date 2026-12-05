# Release 7.0.4 – Abschlussbericht / Abnahme

Stand: 2026-12-05 · Branch `feat/release-7-0-4-admin-usability-sommercup`  
**Tip HEAD:** `47a600c` (Abnahme-Matrix)  
**CI-verifiziert:** `ba21d23` — CL/PG17/E2E/Vercel/Inbox **PASS**  
**Feature-Code-HEAD:** `150d931` (danach Docs/CI-Wiring)  
**Basis:** `origin/main` = `82ce3aa` (docs tip; Feature-Merge `0cd4ba7` = Release 7.0.3)  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/147  
Hinweis: Nachfolgende reine Docs-Commits ändern das Verdict nicht; Gate-Nachweis bleibt `ba21d23` + Feature `150d931`.

---

## PRODUKTIONS-GO / NO-GO

### Verdict: **TECHNISCHER GO** · **PRODUKTIONS-NO-GO** (wartet auf Owner-Freigabe)

Release 7.0.4 ist **technisch freigabefähig** (Admin-Usability + Sommercup-Bildbibliothek + CL-Lösch-Hinweis/Fix).  
**Nicht ausgeführt** (bewusst, Hard Forbidden): kein Merge, kein Prod-Deploy, keine produktiven Daten-/Image-Änderungen, keine Schedule-Regeneration, keine Prod-Migration.

Draft-PR **bleibt Draft**, bis der Owner ausdrücklich freigibt.

---

## Phase 1 – Sommercup 2027 Bildbibliothek

- Dritte Kategorie im Image-Picker: **Sommercup 2027** neben Standard + KSK
- Stabile IDs `sommercup-u7` … `sommercup-u15` → `/sommercup-uN.webp`
- Quell-PNGs lokal (`Sommercup U*.png`, 1448×1086) → optimierte WebP (Quality 82, Aspect 4:3 unverändert)
- Public Cards/Start/Detail: `object-cover`, 4:3; kein Extra-Crest (Branding bereits im Artwork)
- **Keine** Auto-Zuweisung / Rewrite bestehender `image_url`
- Standard- und KSK-Assets unverändert (SHA-Regression in `test:release7-design`)

## Phase 2 – Admin-Turnierübersicht

- Filterleiste analog Inbox/Team-Directory: Suche (Name/Altersklasse/Ort), Altersklasse, Jahr, Serie, Bewerbungsstatus, Aktiv/Archiv, freie Plätze, Sortierung
- Default: aktive kommende Termine chronologisch; Vergangene erreichbar
- Ergebniszähler + Empty State + Reset
- Filterpersistenz via `sessionStorage` (`vfl.admin.tournaments.filters.v1`) beim Zurückkehren aus dem Detail

## Phase 3 – „Spielplan löschen“ (Root Cause)

### Ursache

Der Button war für **Champions League** dauerhaft disabled, weil er an `classicModeActive` (`scheduleEditingEnabled`) hing. Diese Helper-Funktion schließt CL bewusst aus – vorgesehen für **„Direkt generieren“** (bleibt CL-disabled).  
Server-seitig erlaubt `deleteTournamentScheduleAction` Löschen bereits für jede Mode, solange C6-B (Ergebnisse/Live/KO/Completed) nicht blockiert.

### Fix

- Neuer Helper `scheduleClearEnabled`: Clear erlaubt, wenn Draft-Mode = Saved-Mode (**inkl. CL**)
- Disabled-Hinweis zeigt Policy-/Mode-Grund (`schedule-delete-disabled-hint`)
- „Direkt generieren“ bleibt für CL deaktiviert
- Confirm-Modal + Server C6-B unverändert

### Szenarien (Code/Policy)

| Szenario | Erwartung |
| --- | --- |
| CL gespeichert, keine Scores | Delete **enabled** + Confirm |
| Classic gespeichert, keine Scores | Delete **enabled** + Confirm |
| Ergebnisse / Live / KO / Completed / Archiv-Policy | Delete **disabled** + Hint |
| Mode-Mismatch (Draft ≠ Saved) | Delete **disabled** + Hint |
| CL „Direkt generieren“ | weiterhin **disabled** |

---

## Test-Ergebnis-Matrix

| Check | Ergebnis | Nachweis |
| --- | --- | --- |
| Typecheck / Lint / Build / Node CL | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47505400328 |
| Disposable PostgreSQL 17 | **PASS** | same run |
| Inbox SQL Integration | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47505400346 |
| Release 7.0 Browser-E2E | **PASS** | https://github.com/vincebresci-hash/-VfL-Tournament-Hub/actions/runs/47505400352 |
| `test:release7-design` | **PASS** 8/8 | lokal + CI |
| `test:release7-0-4` | **PASS** 4/4 | lokal |
| `test:schedule-consistency` | **PASS** 18/18 | lokal |
| Vercel Preview | **PASS** | https://vercel.com/briefscan-s-projects/vf-l-tournament-hub/Dke7PS6n9TesQLkn4b74AEAA74Ff (@ Tip `ba21d23`) |
| Migrationen | **leer** | keine `supabase/migrations` Diff |

### Screenshots

| Datei | Inhalt |
| --- | --- |
| `screens/r704-sommercup-all-9-desktop.png` | Alle 9 Sommercup 4:3 Covers Desktop |
| `screens/r704-sommercup-all-9-tablet.png` | Gallery Tablet-Capture |
| `screens/r704-sommercup-all-9-mobile.png` | Gallery Mobile-Capture |
| `screens/sommercup-all-9-fixture.html` | Visuelle Kontroll-Fixture |
| E2E `e2e/screenshots/r704-*` | Admin-Filter + Picker + Detail (CI Artifact) |

---

## Migrationen

**Keine.** Keine DB-Schema-Änderung; `image_url` bleibt freier Text-Pfad.

## Forbidden (eingehalten)

- Keine produktiven Datenänderungen
- Keine Schedule-Regen / Score-Änderungen / produktive Löschtests
- Keine Auto-Änderung bestehender Turnierbilder
- Keine Prod-Migration
- Kein Merge / Prod-Deploy ohne Freigabe
- Release 7.1 nicht gestartet
