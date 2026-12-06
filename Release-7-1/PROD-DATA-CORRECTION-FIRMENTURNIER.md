# Prod-Daten-Korrekturvorschlag – Firmenturnier / U16 / U17

Stand: 2026-12-06  
**Nur Vorschlag – keine automatische Prod-Änderung.**

## UI-Mapping (Code)

| AgeGroup | Standardbild |
|----------|--------------|
| U16 | `/u15.webp` (Fallback, kein eigenes Standardfoto) |
| U17 | `/u15.webp` (Fallback) |
| Firmenturnier | `/firmenturnier.webp` |

Quelle: `src/data/tournaments.ts` (`ageGroupImageSrc`).  
Das UI-Mapping ist korrekt: Firmenturnier und U16/U17 sind getrennt.

## Wenn in Prod „Firmenturnier“ auf U16/U17 erscheint

Wahrscheinlich Ursache: in der Datenbank ist `tournaments.image_url` (oder vergleichbares Feld) manuell auf `/firmenturnier.webp` gesetzt bzw. Age-Group falsch erfasst – **nicht** das Code-Default-Mapping.

## Korrekturvorschlag (manuell nach Freigabe)

1. Betroffene Turniere (U16/U17) in Admin öffnen.
2. `image_url` prüfen: wenn `/firmenturnier.webp`, auf leeren Wert oder `/u15.webp` setzen bzw. passendes Jugendbild wählen.
3. `age_group` prüfen: muss `U16`/`U17` sein, nicht `Firmenturnier`.
4. Firmenturnier-Turniere behalten `/firmenturnier.webp`.

Keine Auto-Migration, kein Preview/Prod-Skript ohne Owner-Freigabe.
