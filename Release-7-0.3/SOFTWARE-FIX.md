# Release 7.0.3 – Software-Fix (KO Schedule Consistency)

## Problem

`assessScheduleConsistency` markierte CL-Endrundenspiele ohne Team-/Seed-Feld als inkonsistent, auch wenn gültige Winner-/Loser-Feeder über `next_match_id` / `loser_next_match_id` (+ Slot) vorhanden waren.

Prod-False-Positives (Alter Check):

| Turnier | KO-Issues |
| --- | ---: |
| U12 | 8 |
| U14 | 4 |
| U15 | 4 |
| U16/U17 | 4 |

## Fix

In `src/lib/schedule/schedule-consistency.ts` (Spiegelung der Feeder-Logik aus `knockout-bracket-view.ts`):

- Jede Match-Seite (home/away) separat prüfen
- Gültig: Team-Referenz **oder** Seed **oder** genau ein Winner-/Loser-Feeder
- Weiterhin Fehler bei: fehlend, ungültigem Team/Seed, ungültigem Feeder-Ziel, Zyklus, widersprüchlichen Feedern (mehrere Predecessors auf denselben Slot)
- **Keine** pauschale Unterdrückung der Warnung

## Nicht geändert

- Keine DB-Migration
- Keine Prod-Daten / Schedule-Regen / Score-Änderungen
- Keine Normannia-Korrektur
- Kein Release 7.1
