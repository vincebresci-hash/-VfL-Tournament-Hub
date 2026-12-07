# Release 7.1.1 – VISUAL-ABNAHME

## Status
PDF Owner **PASS**. Mobile Owner **OPEN/FAIL** until Preview re-check.

## Phase A findings
1. Preview is **SSO-gated**, not auto-redirected to Production.
2. Production U15 live HTML still ships **old** dual card layout:
   - `flex flex-col gap-3 sm:hidden` (stacked teams)
   - `hidden … sm:grid` (desktop-only side-by-side)
3. Feature branch `LiveMatchCard` has **no** `sm:hidden` — single `grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]`.
4. In-app Share on Preview previously copied **production** `getSiteUrl()` links → phone opened Prod overflow. Fixed via `rewriteShareUrlForCurrentHost` (QR posters/canonical remain prod).

## Direct links
| Surface | URL |
|---|---|
| **Preview U15 live (use this)** | https://vf-l-tournament-hub-git-feat-releas-d8029c-briefscan-s-projects.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d |
| Production U15 (old layout) | https://vf-l-tournament-hub.vercel.app/live/0ef66a53-46e4-4bdc-a142-c50f81103f9d |

## Owner before (ground truth)
`artifacts/screens/owner-before-*` — VS clipped, stacked teams, huge gap (matches Production dual layout).

## Local fixture retest
**BLOCKED** — no local `.env.local` (Supabase) in this worktree; middleware/SiteHeader require keys.

## Checklist
- [x] Preview vs Prod URL analysis
- [x] Prod HTML layout markers confirmed
- [x] Share Preview→Prod trap fixed in code
- [ ] Owner smartphone on **Preview** U15 link
- [ ] WebKit matrix
- [x] PDF Owner PASS retained
