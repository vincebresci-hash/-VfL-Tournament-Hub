# Release 7.1.1 – VISUAL-ABNAHME

## Status: AGENT VISUAL DONE (Owner final eyes optional)

Phase H forbids deferring visual/PDF acceptance to Owner. Agent captured **and visually reviewed** artifacts below.

## Live header main sponsor (Phase C)
| Item | Value |
|---|---|
| Component | `MainSponsor` (`TournamentSponsorSection.tsx`) via `LivePageView` `compact` |
| Desktop measured | **376 × 119** (target ~380×125; width 340–380, height 110–130) |
| Mobile 390 | 324 × 117 (responsive wide card within viewport) |
| Tablet 768 | 380 × 119 |
| Screenshots | `artifacts/screens/sponsor-desktop.png`, `sponsor-mobile-390.png`, `sponsor-tablet-768.png` |
| Fixture | `artifacts/fixtures/live-header-sponsor.html` |

## Viewport matrix (Prod read-only + fixture)
Viewports: 320 / 360 / 375 / 390 / 414 / 430 / 768 / 1024 / 1440 / 1920 + landscape 390/768  
Surfaces: `/`, `/live`, `/turniere`  
Report: `artifacts/screens/viewport-report.json`  
Horizontal overflow: **0**  
Sample reviewed: `index-320.png` (no clip/overflow), live index desktop, U15 tournament live tab (prod baseline).

### Live states
| State | Status |
|---|---|
| No active matchday | Observed on `/live` („Aktuell findet kein Turnier statt.“) |
| U15 public center (read-only) | Schedule/next/KO visible; no mutating tests |
| Clock / pause / overtime / score flash | Unit contracts PASS (`test:release7-1-1`); live matchday not active → runtime UI **NOT RUN** on prod matchday |
| Bambini public no scores | Unit/CL-sim PASS |

## Preview SSO
Branch Preview URL is Vercel SSO-protected → public visual matrix used Prod for read-only surfaces + local fixture for 7.1.1 sponsor DOM. After push, Owner may open Preview with SSO for final eyes; agent acceptance does **not** depend on Owner screenshots.

## Checklist
- [x] Viewports 320–1920 + landscape captured
- [x] No horizontal page scroll (measured)
- [x] Main sponsor ~380×125 measured (not CSS-class-only)
- [x] PDF pages rendered + reviewed (see PDF-ABNAHME)
- [ ] Live ticking clock on active matchday — **NOT RUN** (no live matchday now; unit contracts cover logic)
