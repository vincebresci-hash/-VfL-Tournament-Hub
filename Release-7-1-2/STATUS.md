# STATUS – Release 7.1.2

| Field | Value |
|---|---|
| Phase | **2 – Final acceptance fix** |
| Branch | `feature/release-7-1-2-smart-tournament-management` |
| Tip HEAD | `8e68c39362e521bdcc0eba6f249ef5b7ba9bd91d` |
| Phase-2 corrections | `10a01b45f2127329845e651e7ae8ef29a07ced41` |
| Phase-2 UI polish | `cb8ae628c8e6a951bc96c3738b6b5d5671586bba` |
| Phase-2 acceptance fix | `8e68c39362e521bdcc0eba6f249ef5b7ba9bd91d` |
| Preview deploy | `8860980219` |
| Preview URL | https://vf-l-tournament-f9rg6ez9p-briefscan-s-projects.vercel.app |
| CI (one-shot) | Vercel **success**; Preview Comments **success** |
| Phase-1 accepted Mehr-fix | `17f1360f58b8fd7c111c8d8c0ee044125d243ea3` |
| Phase-1 Owner visual | **7/7 PASS** |
| Prod merge baseline | `a8c42f4058dfecbdb2b36c6166b60bed0953c83a` |
| Production SHA / deploy | `dcbacfc65300394947559625533e558f5d613aeb` / `8468525627` |
| Tip migration | `20261210150000` |
| DB push | **None** |
| Merge/Prod | **Blocked** — awaiting Owner final review |
| Module C | **Not started** |

## Final acceptance fix

| Item | Status |
|---|---|
| Light-Mode detail panel light + dark text, including desktop OS dark | **DONE** |
| Dark-Mode tokens dark + light text | **DONE** |
| Three admin surfaces share the same panel tokens | **DONE** |
| U10 KSK Court overlap documented read-only | **DONE** |
| Deep links resolve | **DONE** |
| Scoring logic and Phase-1 functions unchanged | **DONE** |

See [PHASE-2-ACCEPTANCE.md](./PHASE-2-ACCEPTANCE.md).

## Known limits

- Preview SSO — authenticated screenshots need Owner login
- If helper tokens cannot be read, helper checks stay **Nicht geprüft**
- Module C not started
- U10 overlap is documented only; schedule not changed

## Closing status

**READY FOR FINAL OWNER REVIEW – STOP**
