# Public-Live layout — Root Cause Analysis (evidence)

Date: 2026-12-10 · Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151

## Owner symptom

On public live with 3 simultaneous U13 matches, logos + names still sit **left/right beside** score + timer, with mid-word wraps (`Herrenber/g`, `Reutlinge/n`, `Böblinge/n`).

## Evidence

### 1) Production still serves the OLD card grid

Fetched `https://vf-l-tournament-hub.vercel.app/live/23050efa-5b9a-442b-bd73-5210c696beb4` (U13, 3 live matches):

- `data-live-match-grid="side-by-side"`
- inline `style="grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)"` → **home | score+clock | away**
- team names use Tailwind `break-words` → mid-word wraps when the side columns are squeezed

Production deploy SHA (GitHub Deployments): `537ea3ea…` from **2026-12-07** — **before** polish commits `7fabd6c` / this follow-up.

### 2) Prior polish WAS on Preview SHA, not Production

- Claimed polish HEAD `7fabd6c` deployed as Preview `8454162661`
  → `https://vf-l-tournament-65lmpfo2j-briefscan-s-projects.vercel.app`
- That Preview is **Vercel SSO protected** (agent fetch redirects to Vercel login).
- Owner visual of the three running U13 matches matches **Production** DOM (side-by-side + `break-words`), not the Preview `teams-above-score` source.

### 3) Why mid-word wraps happen on the old grid

Equal 3-card row → each card ~⅓ viewport. Old 3-column inner grid leaves ~⅓ of that for each team name. Combined with `break-words` / overflow wrap, German club names break mid-token.

## Not the root cause

- Helper Übersicht layout (Owner-accepted; unchanged)
- Phase label Ligaphase (mode-dependent; already correct on Production HTML)
- Missing commit on the hotfix branch (commit existed; wrong **environment** was visually reviewed)

## Fix (this follow-up)

1. Keep / harden `LiveMatchCard` as **vertical stack only** (`teams-above-score`): teams → score → rest → progress
2. Card-width `@container` for team pair 1-/2-col (threshold `22rem`); score never enters the team row
3. Remove `break-words` / `overflow-wrap:anywhere` from public live names
4. Geometry automation + U13 long-name fixtures (score.top ≥ teams.bottom)
5. New immutable Preview for Owner SSO review — **no Production deploy**

## Acceptance note

Until Production is deployed (Owner freigabe), **Production will continue to show the broken layout**. Visual acceptance of this fix must use the new Preview URL after Vercel SSO.
