# Release 7.0.2 – Tournament Card Design

## Bug

Standard-Karten nutzten `aspect-[16/9]`, KSK-Karten `aspect-square` → ungleiche Bildhöhen, versetzte Infoblöcke/Buttons, KSK teils mit großen Letterbox-Flächen oder uneven Grid.

## Entscheidung

**Einheitliches kompaktes 4:3** für alle Public-Tournament-Cards (`TOURNAMENT_CARD_IMAGE_ASPECT_CLASS = "aspect-[4/3]"`).

| Variante | Bewertung |
| --- | --- |
| Square für alle | KSK voll sichtbar, aber hohe Cards + mehr Leerraum neben 16:9-Fotos |
| **4:3 kompakt (gewählt)** | gleiche Höhe; mit echten 4:3-KSK-Card-Assets ohne Letterbox/Crop |
| 16:9 für alle + contain KSK | KSK wird klein mit großen Letterbox-Balken |

Zusätzlich: stabile Min-Höhen für Titel/Ort/Badges/Kapazität, damit Buttons in Grid-Zeilen alignen.

## KSK 4:3 Public Surfaces (Korrektur)

- Neue Landschaftsgrafiken U7–U17 als `public/ksk-u{N}-card.webp` (1448×1086, Ratio 4:3).
- Produktive DB-/Picker-Identität bleibt `/ksk-u{N}.webp` (quadratische Originale 1254×1254) — **keine** Prod-Image-Pfad-Änderung.
- **Alle drei** öffentlichen Surfaces nutzen die Card-Variante via `resolveTournamentCardImageSrc()`:
  1. Startseite (`TournamentCard`)
  2. Turnier-Übersicht / Cards (`TournamentCard`)
  3. Turnier-Detail (`TournamentHero`)
- Überall: `aspect-[4/3]`, `object-cover`, **kein** Extra-VfL-Crest, keine dunklen Sidebars.
- Admin-Picker behält Square-Originale.
- U17-Slot bleibt `ageGroup: "U17"`; Artwork trägt bewusst die Beschriftung **U16/U17**.
- Standardbilder (`/u7.webp`…`/u15.webp`, Firmenturnier) unverändert (SHA-256-Regression); Detail-Standard bleibt 16:9 cover.
- Sponsorenblock auf Detailseiten kompakter (weniger Padding/Höhe).

## Screenshots

Gemischte Standard + KSK Cards (Desktop / Tablet / Mobile):

- `screens/r702-mixed-cards-desktop.png`
- `screens/r702-mixed-cards-tablet.png`
- `screens/r702-mixed-cards-mobile.png`
- Fixture: `screens/card-layout-mixed-fixture.html`

Alle 11 KSK Landscapes (Desktop / Tablet / Mobile):

- `screens/r702-ksk-all-11-desktop.png`
- `screens/r702-ksk-all-11-tablet.png`
- `screens/r702-ksk-all-11-mobile.png`
- Fixture: `screens/ksk-all-11-fixture.html`

Sponsoren kompakt:

- `screens/r702-sponsors-compact-desktop.png`
- `screens/r702-sponsors-compact-tablet.png`
- `screens/r702-sponsors-compact-mobile.png`

Detail-Heroes KSK 4:3 + Standard 16:9 (Desktop / Tablet / Mobile):

- `screens/r702-detail-heroes-desktop.png`
- `screens/r702-detail-heroes-tablet.png`
- `screens/r702-detail-heroes-mobile.png`
- Fixture: `screens/detail-hero-mixed-fixture.html`

Frühere Layout-Entscheidung (vor Landscape-Assets): `artifacts/after-card-layout-4x3-*.png`
