# Release 7.1.1 – PDF-ABNAHME

## Status
**TECHNISCH PASS** (Matrix + Admin-Fidelity U8/U13/U15) — Owner-Reexport nach Redeploy offen; kein Merge / kein GO.

| Gate | Ergebnis |
|---|---|
| U13 Owner-Export (Downloads, vor Fix) | **FAIL 5 Seiten** → Root Cause `PDF-ROOT-CAUSE-U13.md` |
| U13 Admin-Fidelity (Owner-Dichte) | **PASS 3 Seiten** |
| U8 Admin-Fidelity | **PASS 2 Seiten** |
| U15 Admin-Fidelity | **PASS 2 Seiten** |
| Chromium PDF-Matrix (9 Fälle) | **PASS** |

## Matrix-Ziele

| Referenz | Seiten |
|---|---:|
| Bambini kompakt | 1 |
| U8 klassisch, 10 Mannschaften | 2 |
| CL 10 Top 4 | 2 |
| CL 10 Top 8 | 2 |
| U15 CL 11 Top 8 | 2 |
| CL 16 Top 8 | ≤3 |
| U13 CL 18×3×5 Top 16 | **3** |
| CL 18×3×8 Top 16 | ≤4 |

## Root cause U13 (5 → 3)

Pack-Dichte für Tertiary unzureichend bei langen Court-Namen, großen Ergebnisfeldern und vollem KO-Baum → isolierte Gesamttabelle / Endrunde / Partner.  
Fix: dichteres `pdf-tertiary-bracket` + `pdf-pack-secondary-page`; Standings-Keep bei Tertiary gelockert; Partner am Bracket halten. Formatübergreifend über Layout-Bandbreite.

## Artefakte

- Owner FAIL: `artifacts/owner-exports/owner-u13-admin-export-5pages-FAIL.pdf`
- Fidelity: `artifacts/admin-fidelity/u13|u8|u15-admin-fidelity.pdf` + Seiten-PNGs
- Matrix: `artifacts/pdf/*`, `artifacts/pdf/matrix-summary.json`

## Exportweg
Admin → Spielplan → „Spielplan als PDF“ → `SchedulePdfDocument` → `window.print()`.
