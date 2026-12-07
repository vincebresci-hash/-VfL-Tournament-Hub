# Release 7.1.1 – PDF-ABNAHME

## Status
**PASS** — Owner Admin-Reexport U15 visuell und inhaltlich abgenommen (exakt 2 A4-Seiten).

Paginierung unverändert belassen (`packPrimaryPage` + Partner-Grid).  
**2026-12-07 Follow-up:** Mobile/URL-Arbeit hat PDF-Generator **nicht** geändert; Gate bleibt PASS.

## Owner-Gate

| Nachweis | Ergebnis |
|---|---|
| Owner-Export vor Fix (06.12.2026 23:48) | **FAIL** 3 Seiten → `artifacts/owner-u15-admin-export-3pages.pdf` |
| Owner-Reexport nach Fix (07.12.2026 00:22) | **PASS** exakt **2** Seiten → `artifacts/owner-u15-admin-export-2pages-PASS.pdf` |
| Chromium PDF-Matrix | **PASS** |
| Admin-Fidelity U15 | **PASS** |

### Owner-Soll erfüllt
| Seite | Inhalt |
|---|---|
| 1 | Header, vergrößerter Hauptsponsor, QR, 11 Teilnehmer, 22 Ligaspiele, vollständige Gesamttabelle, „Seite 1 / 2“ |
| 2 | Qualifikationshinweis, 8 Endrundenspiele, vollständiger KO-Baum, vier Partnerlogos in einer Reihe, „Seite 2 / 2“ |

- Keine unnötige Zwischenseite.
- Korrekte Seitennummerierung.

## Root cause (behoben)
1. Hinweis-Orphan: `attachQualificationHintToKnockout`.
2. Isolierte Gesamttabelle bei 11 Teams: `packPrimaryPage` / `pdf-pack-primary-page`.
3. Partner 3+1-Wrap: CSS-Grid `repeat(n≤4, 1fr)`.

## Artefakte
- Owner PASS: `artifacts/owner-u15-admin-export-2pages-PASS.pdf` (binary Count=2)
- Owner FAIL (vorher): `artifacts/owner-u15-admin-export-3pages.pdf`
- Matrix: `artifacts/pdf/*`, `artifacts/pdf-pages/*`, `artifacts/pdf/matrix-summary.json`
- Fidelity: `artifacts/admin-fidelity/u15-admin-fidelity.pdf` + `*-p1.png` / `*-p2.png`

## Exportweg
Admin → Spielplan → „Spielplan als PDF“ → `SchedulePdfDocument` → `window.print()`.
