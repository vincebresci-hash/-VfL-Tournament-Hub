# Release 7.1.1 – P0 Teilnehmer fehlen in Preview

## Owner-Abnahme

**Owner PASS** — bestehende Teilnehmer und Mannschaftsnamen in der Preview wieder korrekt.
Umbenennen zeigt erwartungsgemäß den Hinweis auf die ausstehende `display_name`-Migration.
Schema-Fallback-Reads bleiben verbindlich; Speichern weiter migrationsabhängig (**BLOCKED** bis Owner-Freigabe der Migration).

## Ursache (nachgewiesen)

Preview läuft mit App-Code, der `display_name` / `display_name_manual_override` in
`SELECT`-Listen von `applications` und `tournament_external_teams` abfragt.

Diese Spalten existieren auf der Preview-/Prod-DB **noch nicht** (Migrationen
liegen nur als Dateien vor, keine Prod-/Preview-Ausführung).

PostgREST liefert daraufhin einen Spaltenfehler. Die bisherigen Queries nutzten
`data ?? []` und interpretierten den Ladefehler fälschlich als **leeres
Teilnehmerfeld**.

Folgesymptome (U15-Referenz):

| Symptom | Mechanismus |
|---------|-------------|
| 0 bestätigte / 11 eingeplante | leere Participants + Match-IDs als geplant |
| „22 Ligaspiele verweisen auf nicht mehr aktive Teams“ | alle Matches wirken „orphan“ |
| „22 von 0 erwarteten“ | `ceil(0 × matchesPerTeam / 2) = 0` |
| Namen „Team“ / „Heim vs Gast“ | Team-Map leer → Fallback-Labels |
| „0 von 55 Ligaspielen“ | Matchday-Dashboard nutzte für CL volle RR-Formel `n·(n−1)/2` (11 → 55) statt der 22 gespeicherten Ligapartien |

**Keine Löschung von Teilnehmern.** IDs, Matches und Bewerbungen bleiben in der DB.

Produktive 7.1 ohne diese SELECTs bleibt davon unberührt.

## Fix

1. **Abwärtskompatible Reads** (`participant-display-name-compat.ts`):
   - erst mit Display-Spalten laden
   - bei Missing-Column-Fehler Fallback ohne diese Spalten
   - andere DB-Fehler werfen (kein stilles `[]`)
2. **Writes** bleiben bis Migration blockiert (klare Hinweis-Meldung).
3. **Konsistenzprüfung**: leere Participants + vorhandene Matches → „unvollständig geladen“, keine Orphan-/Inaktiv-Warnungen.
4. **Matchday-Fortschritt CL/Bambini/RR**: erwartete Ligaspielzahl = gespeicherte (nicht-cancelled) Fixtures, kein volles Jeder-gegen-jeden.

## Migrationen

Unverändert Datei-only; **keine** Prod-Migration als Workaround.

## TECHNISCHER GO

**NEIN** — P0-Fix muss CI + Preview-Nachweis bestehen; Owner-Abnahme folgt.
