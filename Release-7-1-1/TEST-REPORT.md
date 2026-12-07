# Release 7.1.1 – TEST-REPORT

## Lokal (dieser Tip)

| Prüfung | Ergebnis |
|---|---|
| TypeScript `tsc --noEmit` | **PASS** |
| Lint | **PASS** (0 errors; vorhandene Warnings) |
| Production Build | **PASS** |
| `npm run test:cl-ko-timetable` (14) | **PASS** |
| PDF-Matrix (`render-pdf-matrix.mjs`) | **PASS** 9/9 |
| Admin-Fidelity U13 | **PASS** 3 Seiten |
| Admin-Fidelity U8 | **PASS** 2 Seiten |
| Admin-Fidelity U15 | **PASS** 2 Seiten |
| CI Exact HEAD (GitHub) | **NOT RUN** bis nach Push |
| Playwright e2e / PG17 / Inbox | **NOT RUN** lokal in diesem Tip — CI nach Push |
| Mobile Android Owner | **NOT RUN** |
| U13 produktive Korrektur | **NOT RUN** (Freigabe ausstehend) |

## Endrunden-Regression (Unit)

- CL Top4/Top8/Top16 Feldmatrizen (Paare, Singles, individuelle Namen)
- ≥2 Felder: parallele HF + paralleles Finale/Platz3
- 1 Feld: sequenziell
- Unbekannte/doppelte Feld-IDs abgelehnt
- Feldkonflikte erkannt
- Ohne Platz-3-Spiel

## PDF

Siehe `PDF-ABNAHME.md` und `PDF-ROOT-CAUSE-U13.md`.
