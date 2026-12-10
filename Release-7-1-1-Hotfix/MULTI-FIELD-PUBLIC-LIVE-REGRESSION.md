# Multi-Field Public Live Regression

Stand: 2026-12-10 · PR #151 · teams-above-score (Production still old until Owner deploy)

## Root cause (Owner finding still open)

See `PUBLIC-LIVE-LAYOUT-RCA.md`.

- **Production** (`vf-l-tournament-hub.vercel.app`) still renders `data-live-match-grid="side-by-side"` + `break-words` (deploy 2026-12-07).
- Prior polish lived only on **SSO Preview** — Owner visual of the 3 running U13 matches matched Production DOM.

## Implemented (hotfix branch)

- Public live cards: vertical stack only — LIVE/meta → logos+names → centered score → rest → progress
- `@container` / `@min-[22rem]` for team pair 1-/2-col by **card** width (score never beside teams)
- No mid-word name breaks (`hyphens-none`, `overflow-wrap:normal`)
- Equal multi-live grid + real field names preserved
- Helper Übersicht **unchanged**
- Ligaphase mode-dependent labels **unchanged**

## Automated proof

- Geometry: `scripts/release-7-1-1/public-live-card-geometry.mjs` (U13 long-name fixture, 80 checks)
- Real U13 local screenshots: `proof-real-u13-live3-*.png`
- Fixture proofs: `proof-u13-*.png`
- Source contracts: match-center / names / release-7-1-1 / helper-multi-field checks

## Owner acceptance

Use the **new immutable Preview** (SSO) — Production will stay broken until freigabe deploy. No merge / no prod deploy in this STOP.
