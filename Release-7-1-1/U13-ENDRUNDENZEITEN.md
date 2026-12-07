# U13 Endrundenzeiten / Feldkonflikt – lesende Untersuchung

**Status:** PARTIAL — PDF-Konflikt nachgewiesen; gespeicherte Match-IDs ohne Turnier-ID **BLOCKED**.  
**Keine** produktive Korrektur ohne Owner-Freigabe.

## Owner-Export (aktuell)

| Spiel | Zeit | Feld (PDF) |
|---|---|---|
| Halbfinale 1 | 17:25 | Kreissparkasse Esslingen-Nürtingen Court |
| Halbfinale 2 | 17:25 | Scaffidi Markisen Court |
| Spiel um Platz 3 | 17:35 | Kreissparkasse Esslingen-Nürtingen Court |
| Finale | 17:35 | Kreissparkasse Esslingen-Nürtingen Court |

→ **Spielfeld-Doppelbelegung** Finale + Platz 3 (gleiche Zeit, gleiches Feld).  
Konfiguration: 9′ Spiel · 1′ Wechsel · 3 Felder.

Frühere Beobachtung „Finale 17:30“ war ein Zwischenstand; der aktuelle Owner-PDF zeigt beide Climax-Spiele **17:35** auf demselben Feld.

## Warum der Konflikt nicht verhindert wurde

| Prüfung | Befund |
|---|---|
| Generator-Soll (dieser Tip) | Bei ≥2 ausgewählten Feldern: Finale Feld1 + Platz3 Feld2, parallel |
| Historischer Generator / gespeicherter Plan | Beide Climax-Spiele auf dem ersten Feld möglich |
| Manuelle Feldänderung | möglich; serverseitige Feldkonfliktprüfung war zuvor unvollständig |
| PDF-Darstellung | spiegelt gespeicherte `scheduled_at` + Feldnamen — kein reiner Label-Bug |

## Generator-Soll ab diesem Tip

`resolveKnockoutFields` → nur Admin-Auswahl in Auswahlreihenfolge.  
`buildKnockoutTimetable`:

- ≥2 Felder: HF parallel auf Feld1/2; Finale+Platz3 parallel auf Feld1/2 nach Dauer+Wechsel
- 1 Feld: HF sequenziell → Platz3 → Finale, alles auf dem einen Feld
- Nicht ausgewählte Felder werden nie verwendet

`findKnockoutFieldConflicts` blockiert Speichern bei Überlappungen.

## Korrekturvorschlag (nicht ausgeführt)

Siehe `U13-KORREKTURVORSCHLAG.md`: Platz3 von KSK → Scaffidi, Zeiten 17:25/17:35 belassen.  
Turnier-ID / Match-IDs: **BLOCKED** bis Owner-Nachreichung.

## Maßnahmen ohne Freigabe

- **Keine** Spielplan-Neugenerierung  
- **Keine** Änderung produktiver Anstoßzeiten oder Felder  
- **Keine** Änderung der Endrunden-Feldauswahl
