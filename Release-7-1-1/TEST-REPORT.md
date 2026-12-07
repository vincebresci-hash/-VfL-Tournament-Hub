# Release 7.1.1 – TEST-REPORT

**Exact HEAD:** pending push after KO containment fix  
**Verdict:** TECHNISCHER GO **WIDERRUFEN** · Mobile Owner **FAIL** · PDF Owner **PASS**

## PDF-Owner-Gate
| Suite | Result |
|---|---|
| Owner Admin-Reexport U15 | **PASS** (2 pages) |
| PDF pagination | **UNCHANGED** (nicht angefasst) |

## Preview / Deployment probe
| Check | Result |
|---|---|
| Tip `5ba267a` Deployment | `dpl_C9vqx1GVZJJbJ7PeasrdA2tZ8GJ8` |
| Immutable | `vf-l-tournament-43ir5kx3s-briefscan-s-projects.vercel.app` |
| Preview HTML markers | **0** `sm:hidden`, **36** `data-live-match-card` |
| Preview ohne Auth | SSO 302 **BLOCKED** |
| Prod U15 dual layout | **42×** `sm:hidden` |
| Prod overflow @390 | scrollWidth **792**; hide `#live-ko` → **390** |

## Mobile / KO fix (local fixture with bracket)
| Suite | Result |
|---|---|
| Chromium fixture matrix | **0 overflow** (12) |
| Android Chrome emu 360/390/414 | **0 overflow** (3) |
| DOM measure 360/390/414 + KO | **0 page overflow**; KO internal scroll only |
| WebKit | **BLOCKED** (binary) |
| Owner smartphone Preview | **FAIL** until recheck on new tip |

## Changed in this tip
- `KnockoutBracket.tsx` — contain `.vflko-wrap`
- `LivePageView.tsx` — min-w-0, compact gaps, preview badge, table overflow, `#live-ko`
- `LiveMatchCard.tsx` — inline grid, single kickoff line
- `LiveTournamentProgress.tsx` / sponsors / live page shell
- `live-mobile-abnahme-fixture.ts` — realistic KO bracket
