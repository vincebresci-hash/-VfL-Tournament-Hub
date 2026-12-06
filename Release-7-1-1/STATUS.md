# Release 7.1.1 – STATUS

**Branch:** `feat/release-7-1-1-live-mobile-pdf-polish`  
**Draft-PR:** https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/150  
**Exact HEAD:** `50bfa8c`  
**CI:** `30f6cbe` **grün**; tip `50bfa8c` (docs) erneut laufend  
**TECHNISCHER GO:** **NO-GO** bis Owner Admin-Reexport U15 = 2 Seiten bestätigt  
**Hinweis:** Parallel-Agent meldete fälschlich TECHNISCHER GO — widerrufen wegen offenem PDF-Owner-Gate.

## PDF
| Nachweis | Status |
|---|---|
| Owner-Export 06.12. 23:48 | **FAIL** 3 Seiten (`artifacts/owner-u15-admin-export-3pages.pdf`) |
| Ursache | Isolierte Gesamttabelle (11 Teams ohne Primary-Pack) + Partner 3+1 |
| Fix | `packPrimaryPage` + Partner-Grid |
| Agent Matrix | **PASS** |
| Agent Admin-Fidelity U15 | **PASS** exakt 2 Seiten |
| Owner Preview-Reexport | **NOT RUN** |

## Mobile
Chromium Overflow-Report: **0**. Side-by-side LiveMatchCard. WebKit lokal **BLOCKED** (Browser nicht installiert).

## Grenzen
Kein Merge · kein Prod · keine produktiven Mutationen
