# Release 7.1.1 – VISUAL-ABNAHME

## Status
PDF-Owner visually **PASS**. Mobile Chromium agent **PASS**. Owner Preview eyes for overall polish still welcome. WebKit **BLOCKED**.

## PDF (Owner)
U15 Admin-Export: 2 Seiten, Gesamttabelle auf Seite 1, KO+4 Partner auf Seite 2. Artefakt: `artifacts/owner-u15-admin-export-2pages-PASS.pdf`.

## Mobile (AFTER)
| Item | Value |
|---|---|
| Route | `/live/71171171-7117-4111-8111-711711711711` (`LIVE_ABNAHME_FIXTURE=1`) |
| Layout | Heim \| Score/VS (+ clock) \| Gast |
| Chromium overflow | **0** (320–1920 + landscape) |
| Screenshots | `live-detail-chromium-*.png`, `live-cards-after-*.png` |
| Report | `live-mobile-overflow-report.json` |

## Sponsor (real live page)
| Viewport | Main sponsor |
|---|---|
| 1440 | **380 × 119** |
| 390 | 358 × 117 |
| 320 | 288 × 117 |

## Clock UI
Running Restzeit ticks; paused field frozen (`live-clock-tick-report.json`).

## Checklist
- [x] Owner PDF 2 pages
- [x] Real `/live/[publicId]` (Chromium)
- [x] No horizontal overflow (measured)
- [x] Main sponsor measured
- [ ] WebKit matrix — **BLOCKED**
- [ ] Owner Preview SSO eyes — optional after TECHNISCHER GO
