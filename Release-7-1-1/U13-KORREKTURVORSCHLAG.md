# U13 Endrunde – Korrekturvorschlag (keine Ausführung)

**Status:** Vorschlag only · **keine** automatische Änderung · Owner-Freigabe erforderlich  
**Quelle:** Owner-Admin-Export `artifacts/owner-exports/owner-u13-admin-export-5pages-FAIL.pdf`  
**Turnier:** U13 – Kreissparkassen Next Generation Cup (Datum laut PDF 02.01.2027)  
**Turnier-ID:** BLOCKED — Owner-Admin-URL / ID nachreichen

## Beobachteter Konflikt (PDF = gespeicherte Darstellung)

| Spiel | Zeit | Feld (PDF) |
|---|---|---|
| Halbfinale 1 | 17:25 | Kreissparkasse Esslingen-Nürtingen Court |
| Halbfinale 2 | 17:25 | Scaffidi Markisen Court |
| Spiel um Platz 3 | 17:35 | Kreissparkasse Esslingen-Nürtingen Court |
| Finale | 17:35 | Kreissparkasse Esslingen-Nürtingen Court |

→ **Spielfeld-Doppelbelegung** Finale + Platz 3 (gleiche Zeit, gleiches Feld).

Konfiguration laut PDF-Header: **9 Min Spielzeit · 1 Min Wechselzeit · 3 Felder**.

## Ausgewählte Endrundenfelder (Ableitung aus Export)

Im Export genutzte Endrundenfelder (Reihenfolge der parallelen Halbfinals):

1. Kreissparkasse Esslingen-Nürtingen Court  
2. Scaffidi Markisen Court  
3. Dälken KLE Court (frühere KO-Runden)

Für den Climax-Vorschlag reichen die **ersten zwei** ausgewählten Felder.

## Soll-Zustand (≥2 ausgewählte Felder, 9′ + 1′ Wechsel, Rest 0)

| Uhrzeit | 1. ausgewähltes Feld | 2. ausgewähltes Feld |
|---|---|---|
| 17:25–17:34 | Halbfinale 1 | Halbfinale 2 |
| 17:34–17:35 | Wechsel | Wechsel |
| 17:35–17:44 | **Finale** | **Spiel um Platz 3** |

Turnierende: **17:44**.

## Minimale Änderung

- Match-IDs: nach Owner-ID-Nachreichung aus `tournament_matches` (phase=knockout, rounds semifinal/final/third-place) lesen.
- **Finale:** Feld → 1. ausgewähltes Feld belassen; Zeit 17:35 belassen (falls schon so).
- **Spiel um Platz 3:** Feld von KSK-Court → **2. ausgewähltes Feld (Scaffidi Markisen Court)**; Zeit 17:35 belassen.
- Halbfinals: unverändert (bereits parallel korrekt).
- Keine Neugenerierung der Ligaphase / früheren KO-Runden.

## Konfliktprüfung nach Vorschlag

- Keine Feld-Doppelbelegung mehr.  
- KO-Abhängigkeiten: Final/Platz 3 starten nach HF-Ende + Wechsel (17:35 = 17:25 + 9 + 1).  
- Keine Änderung von Teilnehmern, Seeds, Ergebnissen, Winner/Loser-Links.

## Generator-Fix (Code, ab diesem Tip)

`buildKnockoutTimetable` plant bei ≥2 ausgewählten Feldern Finale + Platz 3 **parallel** auf Feld 1/2; bei 1 Feld sequenziell Platz 3 → Finale.  
Manuelle Speicherung prüft `findKnockoutFieldConflicts` serverseitig.

## Freigabe

Keine Korrektur ohne ausdrückliche Owner-Freigabe. Nach Freigabe: gezieltes UPDATE der zwei Match-Zeilen (Feld-ID Platz 3), kein Full-Regen.
