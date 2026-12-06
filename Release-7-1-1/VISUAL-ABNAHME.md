# Release 7.1.1 – VISUAL-ABNAHME

## Status: AGENT VISUAL DONE for P0 mobile — Owner final eyes on Preview

## Owner ground truth (BEFORE)
- `artifacts/screens/owner-before-*` / Cursor assets `ChatGPT-Bild_6._Dez._2026__23_44_28*` / `23_44_35*`
- NÄCHSTES SPIEL: card clipped, VS cut off
- WEITERE SPIELE: teams left-stacked, VS far right, huge gap

## AFTER (feature code, real `/live/[publicId]`)
| Item | Value |
|---|---|
| Route | `/live/71171171-7117-4111-8111-711711711711` with `LIVE_ABNAHME_FIXTURE=1` |
| Layout | Heim logo/name \| Score/VS (+ clock) \| Gast logo/name |
| Chromium overflow | **0** (320–1920 + landscape) |
| Screenshots | `live-detail-chromium-*.png`, `live-cards-after-390.png` |
| Report | `live-mobile-overflow-report.json` |

## Sponsor on REAL live page (not only HTML fixture)
| Viewport | Main sponsor |
|---|---|
| 1440 | **380 × 119** |
| 390 | 358 × 117 in viewport |
| 320 | 288 × 117 in viewport |

## Clock UI
Reviewed on 390: running Restzeit ticks; paused field frozen; progress bar inside card.

## WebKit
**BLOCKED** — not installed; do not treat Chromium PASS as WebKit PASS.

## Checklist
- [x] Real `/live/[publicId]` tested (not only index/fixture HTML)
- [x] Viewports 320–1920 + landscape (Chromium)
- [x] No horizontal page scroll (measured)
- [x] Before/after vs Owner screenshots
- [x] Main sponsor measured on real live page
- [ ] WebKit matrix — **BLOCKED**
- [ ] Owner Preview SSO eyes — pending
