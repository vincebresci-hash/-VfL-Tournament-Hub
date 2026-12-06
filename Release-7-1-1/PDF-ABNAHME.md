# Release 7.1.1 – PDF-ABNAHME

## Root cause (U15 empty/hint page)
Forced KO `break-before: page` orphaned the CL qualification hint between league table (page 1) and KO (page 3). Fixed generally via `planPdfPagination` + hint attachment to KO when a forced page break would orphan it.

## U15 reference (CL 11/1 Top8)
| Check | Result |
|---|---|
| Page count | **exactly 2** |
| P1 | Header, crest, enlarged main sponsor, QR, 11 participants, 22 league matches, full table, „Seite 1 / 2“ |
| P2 | Qualification hint **with** KO block (not alone), 8 KO matches, KO tree, enlarged partners, „Seite 2 / 2“ |
| Empty / hint-only page | **none** |
| Artifacts | `artifacts/pdf/cl-11-1-top8-u15.pdf`, `artifacts/pdf-pages/cl-11-1-top8-u15-p1.png`, `…-p2.png` |

## Format matrix (real Chromium generator + visual page render)

| Variant | Expected | Actual | Visual |
|---|---|---|---|
| Bambini | 1 | **1** | PASS |
| Classic 2 groups | 2 | **2** | PASS |
| CL 10/1 Top4 | 2 | **2** | PASS |
| CL 10/1 Top8 | 2 | **2** | PASS |
| CL 11/1 Top8 U15 | **exactly 2** | **2** | PASS |
| CL 16/2 Top8 | max 3 | **3** | PASS |
| CL 18/3 ×5 Top16 | max 3 | **3** | PASS |
| CL 18/3 ×8 Top16 | max 4 | **3** | PASS |

Summary JSON: `artifacts/pdf/matrix-summary.json`  
All page PNGs: `artifacts/pdf-pages/*-pN.png`

## Sponsors & print polish
- Main sponsor PDF: 245×94 (~+46% vs prior 168×64)
- Partners PDF: 185×62 (~+57% / +63% vs 118×38)
- Score boxes: 26×18 retained/enlarged
- Table contrast: stronger row borders
- KO tree intact; Final listed before P3 in schedule list (odd kickoff chronology on live U15: P3 13:40 before Final 13:50 — **document only**)

## Automated regression
- `npm run test:pdf-layout` — planner bands + anti-orphan source contracts
- `npm run test:pdf-matrix-711` — generate PDFs, assert page counts, reject empty/hint-only pages, render every page

## Status
**PASS** (agent-generated + visually reviewed). No Owner deferral for PDF pagination.
