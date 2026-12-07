# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**TECHNISCHER GO:** **NEIN**

## Aktiver P0

Teilnehmer fehlten in Preview, weil `display_name`-SELECTs ohne Migration scheiterten und als leere Liste gewertet wurden.

Details: `Release-7-1-1/P0-PARTICIPANT-LOAD.md`

Fix (dieser Tip): abwärtskompatible Reads, keine stillen leeren Listen, CL-Fortschritt gegen gespeicherte Fixtures, Konsistenz ohne Falsch-Orphans.

## Feature-Stand

| Bereich | Stand |
|---------|--------|
| Mobile P0 / PDF U15+U8 2 Seiten | erhalten |
| Mannschaftsnamen-Bearbeitung | Code vorhanden; **Schreiben** braucht Migration; **Lesen** jetzt ohne Migration |
| Expliziter Bambini-Modus | Code vorhanden; Speichern braucht Migration |
| Preview-Auth automatisiert | BLOCKED (Vercel Authentication) |

## Migrationen (Datei only, keine Prod-Ausführung)

- `20261207120000_release_7_1_1_participant_display_name.sql`
- `20261207121000_release_7_1_1_bambini_competition_format.sql`

## Grenzen

Kein Merge · kein Prod · keine Prod-Migration · kein Restore · keine Spielplan-Neugenerierung · kein 7.1.2
