# U13 Endrundenzeiten – lesende Untersuchung (Release 7.1.1)

**Status:** PARTIAL — Codepfad und Generator-Soll vollständig; gespeicherte Prod-Zeiten für das Owner-Turnier noch ohne Turnier-ID **BLOCKED**.

## Owner-Beobachtung (PDF-Export)

| Spiel | Zeit |
|---|---|
| Halbfinale | 17:25 |
| Finale | 17:30 |
| Spiel um Platz 3 | 17:35 |

Konfigurierte Spielzeit: **9 Minuten**.

Auffälligkeiten:

1. Finale beginnt 5 Minuten nach Halbfinal-Anstoß → physisch unmöglich bei 9′ Spieldauer + Wechsel.
2. Finale steht zeitlich **vor** Spiel um Platz 3.

## Generator-Soll (aktueller Code, keine Datenänderung)

Quelle: `src/lib/schedule/knockout.ts` → `KNOCKOUT_SCHEDULE_WAVES`:

1. Achtelfinale  
2. Viertelfinale  
3. Halbfinale (+ placement-5/7)  
4. **third-place**  
5. **final**

Wellenabstand (`knockout-timetable.ts`):

`durationMinutes + max(breakMinutes, minimumRestMinutes)`

Kommentar im Code nennt bereits den historischen Produktionsdefekt `17:30→17:39` (zu eng); korrekter Abstand bei 9′ + Wechsel wäre ≥ Dauer + Gap.

## PDF-Darstellung

- Admin-PDF zeigt gespeicherte `scheduled_at` als Berlin-Uhrzeit (`formatBerlinClock`).
- `sortPdfKnockoutSchedule` sortiert nach **gespeicherter Zeit**, danach Nummer.
- Daraus folgt: Wenn das PDF Finale vor Platz 3 listet, sind die **gespeicherten** Anstoßzeiten so; kein reiner Label-Bug im Sortierer.

## Bewertung

| Hypothese | Ergebnis |
|---|---|
| Reiner Darstellungsfehler (PDF verdreht Zeiten) | Unwahrscheinlich — Sortierung spiegelt gespeicherte Zeiten |
| Aktueller Generator erzeugt 5′-Abstand HF→Finale | Nein — Wellenabstand erzwingt Dauer+Gap |
| Gespeicherter Spielplan weicht vom aktuellen Generator ab (älter / manuell) | **Wahrscheinlich** |
| Platz-3 vor Finale im Generator | Soll ja; Owner-Daten zeigen nein → gespeicherte Daten |

## Maßnahmen (ohne Owner-Freigabe)

- **Keine** Spielplan-Neugenerierung  
- **Keine** Änderung produktiver Anstoßzeiten  
- Korrekturvorschlag erst nach Identifikation der Turnier-ID und lesendem Abgleich der Match-Zeilen (HF / Final / third-place: `scheduled_at`, `duration`, Felder, Winner/Loser-Refs)

## Blocker

- Owner-Turnier-ID für „U13 – Kreissparkassen Next Generation Cup“ in Preview/Admin noch nicht verbindlich bekannt (nur U8 `64711cf5-…`, U15 `0ef66a53-…`).
- Preview hinter Vercel Authentication → Agent ohne SSO keine Live-Lesung der Admin-PDF-Zeiten.

Nach Owner-Bereitstellung der U13-Admin-URL: gespeicherte Zeiten dokumentieren und ggf. Korrekturvorschlag (Regenerierung vs. gezielte Zeitkorrektur) zur Freigabe vorlegen.
