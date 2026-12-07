# Release 7.1.1 – PDF-ABNAHME

## Status
**TECHNISCH PASS (Matrix inkl. U13 tertiary)** — Owner-Reexport U8/U13/U15 und Android-Mobile bleiben separat offen; kein Merge / kein GO.

| Gate | Ergebnis |
|---|---|
| U15 Owner Admin-Export | **PASS** (exakt 2 Seiten, unverändert) |
| U8 klassisch (Owner-Export-Soll) | **TECHNISCH PASS** (exakt 2 Seiten Matrix + Admin-Fidelity) — Owner-Reexport noch ausstehend |
| U13 CL 18×3×5 Top16 | **TECHNISCH PASS** (exakt 3 Seiten Matrix: Liga → Tabelle+Endrunde → Bracket+Partner) — Owner-Reexport noch ausstehend |
| Chromium PDF-Matrix (Admin-Print-CSS) | **PASS** |
| Admin-Fidelity U15 | **PASS** |
| Admin-Fidelity U8 classic | **PASS** |

## Owner-Soll U8 (klassische Gruppen)

Konfiguration: 10 Teams · 2×5 · 20 Gruppenspiele · 4 Endrunde · 1 Feld · A4 Quer · Hauptsponsor + 4 Partner.

| Seite | Inhalt |
|---|---|
| 1 | Header, Hauptsponsor, Teilnehmer beider Gruppen, alle 20 Gruppenspiele |
| 2 | Gruppentabellen A\|B nebeneinander, 4 Endrundenspiele, vollständiger KO-Baum, 4 Partnerlogos in einer Reihe |

Vorher: **FAIL** 3 Seiten (isolierte Tabellenüberschriften / Tabellen-only Zwischenseite).

## Owner-Soll U15 (CL Top 8) — unverändert PASS

| Seite | Inhalt |
|---|---|
| 1 | Header, Hauptsponsor, QR, 11 Teilnehmer, 22 Ligaspiele, Gesamttabelle |
| 2 | Qualifikationshinweis, 8 Endrundenspiele, KO-Baum, 4 Partnerlogos |

## Root cause (behoben, formatübergreifend)
1. CL Hinweis-Orphan: `attachQualificationHintToKnockout`.
2. CL isolierte Gesamttabelle: `packPrimaryPage` / `pdf-pack-primary-page` (secondary start = knockout).
3. Classic isolierte Tabellenseite: `secondaryPageStartsAt = "standings"` + `packSecondaryPage` / `pdf-pack-secondary-page` + `standingsMultiColumn`.
4. Partner 3+1-Wrap: CSS-Grid `repeat(n≤4, 1fr)`.
5. Large CL Top16 (Owner U13 5 Seiten): `tertiaryBracketPage` — Seite 2 = Gesamttabelle+Endrunde, Seite 3 = Bracket+Partner; denseres `pdf-pack-primary-page` für `cl-multi` hält 45 Liga auf Seite 1; Pack-Primary darf den Standings-Break bei `secondary-at-standings` nicht mehr aufheben.

Keine U8/U13/U15-Sonderhacks — Bandbreite über Layout, Mannschafts-/Spiel-/KO-Anzahl.

## Artefakte
- Owner U15 PASS: `artifacts/owner-u15-admin-export-2pages-PASS.pdf`
- Matrix: `artifacts/pdf/*`, `artifacts/pdf-pages/*`, `artifacts/pdf/matrix-summary.json` inkl. `classic-u8-10-1-ko4`
- Fidelity U15: `artifacts/admin-fidelity/u15-admin-fidelity.pdf` + `*-p1/p2.png`
- Fidelity U8: `artifacts/admin-fidelity/u8-admin-fidelity.pdf` + `*-p1/p2.png`

## Exportweg
Admin → Spielplan → „Spielplan als PDF“ → `SchedulePdfDocument` → `window.print()`.
