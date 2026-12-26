# STATUS – Release 7.1.2

| Field | Value |
|---|---|
| Phase | **2 – Module B readiness (Owner review)** |
| Branch | `feature/release-7-1-2-smart-tournament-management` |
| Tip HEAD | `90980573f1a8d4fa3abc9367625f58197b4cca3d` |
| Phase-2 feature | `2b34184` |
| Preview deploy | `8859761881` |
| Preview URL | https://vf-l-tournament-hh8eiamb9-briefscan-s-projects.vercel.app |
| CI (one-shot) | Vercel **success**; Preview Comments **success** |
| Phase-1 accepted Mehr-fix | `17f1360f58b8fd7c111c8d8c0ee044125d243ea3` |
| Phase-1 docs pin | `77818c2f70cabf6e9074df7d7ddf6940b4d8c36b` |
| Phase-1 Preview | `8474464755` · https://vf-l-tournament-2ukuo8mfy-briefscan-s-projects.vercel.app |
| Phase-1 Owner visual | **7/7 PASS** (Mehr Dashboard/overview/steuerung; extra actions, positioning, mobile, dark-mode) |
| Prod merge baseline | `a8c42f4058dfecbdb2b36c6166b60bed0953c83a` |
| Production SHA / deploy | `dcbacfc65300394947559625533e558f5d613aeb` / `8468525627` |
| Feature vs main | **0 behind, 8+ ahead** — no rebase required |
| Tip migration | `20261210150000` |
| DB push | **None** |
| Merge/Prod | **Blocked** — awaiting Owner Phase-2 review |
| Module C | **Not started** |

## Phase-1 acceptance (Owner)

| Item | Status |
|---|---|
| Mehr menu Dashboard / overview / steuerung | **PASS** |
| Extra actions visible, positioning, mobile, dark-mode | **PASS** |
| Accepted fix SHA | `17f1360` |
| Docs pin | `77818c2` |

Intervening Tournament Hub work after Phase 1 (incl. U7 nachmittags schedule swaps/optimize on 2026-12-16 for `97e4202b-3235-41c9-b2e4-57d87182ee68`) was **shared-DB data only**, not git. Productive schedules left unchanged by Phase 2 (read-only readiness). A later Preview `8518252306` / `7502183` is a separate public API branch based on `dcbacfc`; it is **not** on this feature branch and **not** on `origin/main`. Phase 2 does not overwrite that work.

## Module B

| Item | Status |
|---|---|
| Pure readiness evaluator + German statuses | **DONE** |
| Batched read-only loader | **DONE** |
| Dashboard / overview / steuerung chips + detail | **DONE** |
| Unknown ≠ passed; N/A excluded; critical not hidden by % | **DONE** |

## Known limits

- Preview SSO — authenticated screenshots need Owner login
- Preview helper service fail-closed (no SERVICE_ROLE on Preview) → helper/QR checks stay **Nicht geprüft** when tokens cannot be read
- Tournament info only counted when a `tournament-info` send is nachweisbar in `tournament_communications`
- Module C not started

## Closing status

**RELEASE 7.1.2 – PHASE 2 – MODULE B – READY FOR OWNER REVIEW**
