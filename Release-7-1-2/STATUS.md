# STATUS – Release 7.1.2

| Field | Value |
|---|---|
| Phase | **3 – Module C schedule optimizer (preview)** |
| Branch | `feature/release-7-1-2-smart-tournament-management` |
| Phase-2 close tip | `161b25287f2124bae424ba6af2b6c64f60b88a90` |
| Tip HEAD | `008dc5a30fafa6610f33f1c427280b2026725bb7` |
| Preview deploy | `8867800478` |
| Preview URL | https://vf-l-tournament-f2mw5fxxh-briefscan-s-projects.vercel.app |
| CI (one-shot) | Vercel **success**; Preview Comments **success** |
| Phase-2 Owner | **Accepted** — see [PHASE-2-CLOSE.md](./PHASE-2-CLOSE.md) |
| Phase-1 Owner visual | **7/7 PASS** |
| Prod merge baseline | `a8c42f4058dfecbdb2b36c6166b60bed0953c83a` |
| Production SHA / deploy | `dcbacfc65300394947559625533e558f5d613aeb` / `8468525627` |
| Tip migration | `20261210150000` |
| DB push | **None** |
| Productive schedule writes | **None** |
| Merge/Prod | **Blocked** |
| Module C | **Preview implemented** — apply deferred to Phase 4 |
| U10 `308f82ec-…` | **0 critical**; 11:20 = 42 KSK / 43 LMN / 44 Martin |

## Phase 3

| Item | Status |
|---|---|
| Optimizer core `src/lib/schedule/optimize/` | **DONE** |
| Preview UI on Spielplan | **DONE** |
| Variants A/B/C | **DONE** |
| Four formats + Bambini dual 3v3 | **DONE** |
| Preview only, no persist | **DONE** |
| Tests `test:release7-1-2-module-c` | **DONE** |

See [PHASE-3.md](./PHASE-3.md) and [SCHEDULE-OPTIMIZER.md](./SCHEDULE-OPTIMIZER.md).

## Known limits

- Preview SSO — authenticated screenshots need Owner login
- Apply / confirm path is Phase 4 and not started
- Admin Dark-Mode chrome is still unused; optimizer tokens already follow `[data-admin-theme="dark"]`

## Closing status

**RELEASE 7.1.2 – PHASE 3 – MODULE C – READY FOR OWNER REVIEW**
