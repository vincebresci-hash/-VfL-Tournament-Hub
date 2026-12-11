# Rollback – Release 7.1.2

## App rollback

Prefer Vercel rollback to last known good Production deploy **`8468446709`** (merge `a8c42f4` / docs tip lineage on main). Exact rollback SHA/deploy to be re-pinned at Final Gate.

## DB rollback

- Phase 0–6: **no remote migrations applied** → nothing to roll back in DB for this release yet.
- If a future freigegebene additive migration ships: document down-migration / expand-contract before apply; never destructive down on shared prod without Owner freigabe.

## Feature flag mindset

Prefer shipping Module A as pure UI/nav so rollback = redeploy previous app build with zero schema dependency.
