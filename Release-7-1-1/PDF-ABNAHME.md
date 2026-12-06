# Release 7.1.1 – PDF-ABNAHME

## Status
**CONDITIONAL PASS (agent) / Owner-Reexport required**

Owner Admin-Export vom 06.12.2026 23:48 erzeugte **3 Seiten** → archiviert als `artifacts/owner-u15-admin-export-3pages.pdf`. Frühere PASS-Meldung widerrufen.

Nach Korrektur (`packPrimaryPage` + Partner-Grid):

| Nachweis | Ergebnis |
|---|---|
| Owner-Export (vor Fix) | **FAIL** 3 Seiten |
| Chromium PDF-Matrix | **PASS** (inkl. U15 = 2) |
| Admin-Fidelity U15 (11 Teams, lange Namen, 26×18 Ergebnisfelder, 4 Partner) | **PASS** exakt 2 Seiten |
| Owner-Reexport auf Preview mit Fix | **NOT RUN** |

## Root cause
1. Hinweis-Orphan war bereits behoben (`attachQualificationHintToKnockout`).
2. Isolierte **Gesamttabelle**: `keepStandingsTogether` + fehlende Pack-Dichte bei **11 Teilnehmern** (`pdf-small-tournament` nur ≤10) → Tabelle rutschte allein auf Seite 2, KO auf Seite 3.
3. Partner: feste 185px-Flex-Kacheln → Wrap 3+1.

## Fix (generisch)
- `planPdfPagination.packPrimaryPage` für CL-single 14–36 Liga + forced KO.
- `pdf-pack-primary-page` komprimiert Primary-Page (Header/Liga/Tabelle).
- Partner: CSS-Grid `repeat(n≤4, 1fr)`.
- Regression: Standings-only-Seiten auf CL-single 2-Seiten-Fällen + U15 Inhaltsasserts.

## Soll nach Owner-Reexport
| Seite | Inhalt |
|---|---|
| 1 | Header, Hauptsponsor, QR, 11 Teilnehmer, 22 Liga, Gesamttabelle, „Seite 1 / 2“ |
| 2 | Qualifikationshinweis, 8 Endrunde, KO-Baum, 4 Partner in einer Reihe, „Seite 2 / 2“ |

## Artefakte
- Owner FAIL: `artifacts/owner-u15-admin-export-3pages.pdf`
- Matrix: `artifacts/pdf/*`, `artifacts/pdf-pages/*`, `artifacts/pdf/matrix-summary.json`
- Fidelity: `artifacts/admin-fidelity/u15-admin-fidelity.pdf` + `*-p1.png` / `*-p2.png`

## Exportweg
Admin → Spielplan → „Spielplan als PDF“ → `SchedulePdfDocument` → `window.print()`.
