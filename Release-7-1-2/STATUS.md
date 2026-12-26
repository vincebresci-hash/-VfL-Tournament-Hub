# STATUS – Release 7.1.2

| Field | Value |
|---|---|
| Phase | **2 – Final UI polish** |
| Branch | `feature/release-7-1-2-smart-tournament-management` |
| Tip HEAD | `cb8ae628c8e6a951bc96c3738b6b5d5671586bba` |
| Phase-2 corrections | `10a01b45f2127329845e651e7ae8ef29a07ced41` |
| Phase-2 UI polish | `cb8ae628c8e6a951bc96c3738b6b5d5671586bba` |
| Preview deploy | `8860732246` |
| Preview URL | https://vf-l-tournament-36i96j4j1-briefscan-s-projects.vercel.app |
| CI (one-shot) | Vercel **success**; Preview Comments **success** |
| Phase-1 accepted Mehr-fix | `17f1360f58b8fd7c111c8d8c0ee044125d243ea3` |
| Phase-1 Owner visual | **7/7 PASS** |
| Prod merge baseline | `a8c42f4058dfecbdb2b36c6166b60bed0953c83a` |
| Production SHA / deploy | `dcbacfc65300394947559625533e558f5d613aeb` / `8468525627` |
| Tip migration | `20261210150000` |
| DB push | **None** |
| Merge/Prod | **Blocked** — awaiting Owner Phase-2 re-review |
| Module C | **Not started** |

## Final UI polish

| Item | Status |
|---|---|
| Detail panel light in Light-Mode / dark in Dark-Mode via existing helper tokens | **DONE** |
| Readability, spacing, contrast | **DONE** |
| Percent verified against all 11 criteria on 25 active tournaments | **DONE** |
| Checkpoint Turnierinformationen versendet visible + Kommunikation deep link | **DONE** |
| Mobile wrap + tap-sized deep links | **DONE** |
| Scoring logic and Phase-1 functions unchanged | **DONE** |

## Percent verification (read-only, 2026-12-26)

Formula: `round(100 * ready / counted)` where counted excludes **Nicht zutreffend** and **Nicht geprüft**.

All 25 active tournaments matched. Examples:

- U15: 8/9 → **89%** · Handlungsbedarf (`info_sent` Bereit)
- U14: 8/10 → **80%** · Handlungsbedarf
- U10: 7/10 → **70%** · Kritischer Fehler (critical remains visible)

## Known limits

- Preview SSO — authenticated screenshots need Owner login
- If helper tokens cannot be read, helper checks stay **Nicht geprüft**
- Module C not started

## Closing status

**RELEASE 7.1.2 – PHASE 2 – FINAL UI POLISH – READY FOR RE-REVIEW**
