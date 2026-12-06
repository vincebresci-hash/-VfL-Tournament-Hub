# Release 7.1.1 – IMPLEMENTATION

## HEAD
See `STATUS.md` / Draft PR #150 tip after push.

## P0 Mobile fix
**Files:** `LiveMatchCard.tsx`, `LivePageView.tsx`, `LiveMatchClock.tsx`, `TournamentSponsorSection.tsx`, `globals.css`, live abnahme fixture + capture scripts.

**Change:** Replace dual mobile stack / desktop grid with one responsive `grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]` card; constrain widths with `min-w-0` / `max-w-full`; clock under score; denser padding; remove `html{overflow-x:hidden}` clip; live header sponsor column fixed ~380px.

**Abnahme harness:** `LIVE_ABNAHME_FIXTURE=1` serves reserved publicId on real `/live/[publicId]` (no prod data). Capture via `npm run test:live-mobile-711` using **localhost** (Next 16 blocks client hydration on bare `127.0.0.1`).

## PDF (preserved)
`packPrimaryPage` / partner grid already on branch; agent U15 = 2 pages. Mobile follow-up did not re-touch PDF render code.

## Grenzen
Kein Merge, kein Prod, Owner Preview visual next.
