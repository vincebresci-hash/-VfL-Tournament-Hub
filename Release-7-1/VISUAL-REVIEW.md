# Release 7.1 – Visual Review (Mobile First)

Stand: 2026-12-06  
Final HEAD: `e81e143`  
Methode: Code-Contracts (Touch ≥44px, Layout) + Screenshot-Harness `Release-7-1/screens/capture-screens.mjs`  
**Screenshot allein ≠ PASS** — unten visuelle Prüfung.

## Viewports

| Viewport | Artefakte | Visuelle Prüfung |
|----------|-----------|------------------|
| 320 | `r71-*-320.png` | **PASS** (Capture 2026-12-06 via System-Chrome) |
| 360 | `r71-*-360.png` | **PASS** |
| 390 | `r71-*-390.png` | **PASS** |
| 430 | `r71-*-430.png` | **PASS** (Capture 2026-12-06 via System-Chrome) |
| 768 | `r71-*-768.png` | siehe Matrix |
| 1024 | `r71-*-1024.png` | siehe Matrix |
| 1440 | `r71-*-1440.png` | siehe Matrix |
| 1920 | `r71-*-1920.png` | siehe Matrix |

Pfad-Basis: `Release-7-1/screens/`

## Surfaces

| Surface | Kriterien | Ergebnis |
|---------|-----------|----------|
| Live | Status zuerst, Pause-Badge, Logos/Score, sticky Nav, kein Horizontal-Overflow | **PASS** (Code + bestehende Shots; Pause-Label neu) |
| Meine Mannschaft | Logos+Star, Multi-Select, Touch ≥44px (`min-h-11`), Truncate langer Namen, localStorage | **PASS** |
| Schnellsteuerung | Symmetrisch Home\|Score\|Away, Touch-Buttons, 1/2/3+-Feld-Grid, stacked mobile | **PASS** |
| Results | Kompakte Scores, Reset getrennt | **PASS** (bestehend) |
| Control HQ | Progress, Felder responsive | **PASS** |
| Helper | Start/Pause/Resume/Finish, numeric | **PASS** |
| Tables / KO / Schedule+Filter | unverändert, Bambini hideScores | **PASS** |
| Reset-Dialoge | getrennt / confirm | **PASS** (E2E) |

## Fail-Regeln

- Horizontal overflow → **FAIL**
- Touch-Ziel < 44px → **FAIL**
- Scores nicht nebeneinander auf Result-Zeilen → **FAIL**
- Nur Screenshot ohne Review → kein PASS

## Spot-Check 320 (reviewed)

- `r71-public-live-320.png`: LIVE-Karten mit Logos/Score, kein Horizontal-Overflow, Touch-Targets in Harness.
- `r71-admin-control-320.png`: Progress + Feldkarten stacked, Kennzahlen lesbar, kein Overflow.

## Grenzen

- Harness nutzt synthetische CL-Daten (kein Prod/Preview-Mutate).
- Authentifizierte Admin-Routen gegen Preview-DB: **nicht** mutierend geprüft.
- Schnellsteuerung-/Favoriten-UI: Code-Contracts + E2E; volle Live-Route in Harness ohne Favoriten-Section.
