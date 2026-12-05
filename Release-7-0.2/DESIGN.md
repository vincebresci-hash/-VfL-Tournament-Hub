# Release 7.0.2 – Tournament Card Design

## Bug

Standard-Karten nutzten `aspect-[16/9]`, KSK-Karten `aspect-square` → ungleiche Bildhöhen, versetzte Infoblöcke/Buttons, KSK teils mit großen Letterbox-Flächen oder uneven Grid.

## Entscheidung

**Einheitliches kompaktes 4:3** für alle Public-Tournament-Cards (`TOURNAMENT_CARD_IMAGE_ASPECT_CLASS = "aspect-[4/3]"`).

| Variante | Bewertung |
| --- | --- |
| Square für alle | KSK voll sichtbar, aber hohe Cards + mehr Leerraum neben 16:9-Fotos |
| **4:3 kompakt (gewählt)** | gleiche Höhe, weniger Leerraum, KSK weiter `object-contain` auf Navy ohne Crop/Verzerrung |
| 16:9 für alle + contain KSK | KSK wird klein mit großen Letterbox-Balken |

Zusätzlich: stabile Min-Höhen für Titel/Ort/Badges/Kapazität, damit Buttons in Grid-Zeilen alignen. Original-Grafikdateien unverändert (nur CSS/Layout).

Detail-Hero bleibt bewusst differenziert (`TournamentHero`: KSK square/4:3, Standard 16:9) — Fokus des Bugs war die Card-Grid-Oberfläche (Startseite + Übersicht).
