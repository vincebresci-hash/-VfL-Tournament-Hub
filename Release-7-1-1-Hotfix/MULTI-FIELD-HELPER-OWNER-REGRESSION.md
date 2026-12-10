# Multi-Field Helper – Owner Regression (P0)

Stand: 2026-12-10 · Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151  
**Correction migration:** not required (app fix only; remote tip remains `20261210150000`)

## Exact root cause (evidence)

Owner acceptance on shared DB `ogopebvpojuvheimzged` showed:

| Step | Evidence |
|---|---|
| Admin multi-select 2/3 fields | PASS – audit `helper_token_issue` with `field_ids_len` 2 and 3 |
| RPC `issue_tournament_helper_token_multi` | PASS – tokens + join rows present |
| Exchange / session-bind | PASS – audit `helper_session_exchange` with matching `field_ids_len` |
| Single-field helper UI | PASS (Owner) |
| Multi-field helper UI (≥2) | FAIL (Owner) |

**Confirmed cause:** `/helper/uebersicht` embedded a full `HelperFieldBoard` per granted field, and each board mounted its own `LiveAutoRefresh` on the **singleton** browser Supabase client using the **same** Realtime channel topic `live-tournament-${tournamentId}`.

- 1 field → one subscriber → works  
- 2/3 fields → N concurrent channel/subscribe + N× `router.refresh` / poll → Realtime clash + refresh storm → multi-field overview not acceptable  

Artifacts (read-only probes, no secrets):

- `artifacts/multi-field/multi-token-inventory.json`
- `artifacts/multi-field/audit-field-ids.json`
- `artifacts/multi-field/u13-recent-audit.json`
- `artifacts/multi-field/pgrst-rpc-probe.json` (both issue RPCs visible in schema cache)
- `artifacts/multi-field/mutation-patch-probe.json` / `ctx-allows-probe.json` (membership PASS)

Not the cause (ruled out with evidence): missing migration, PostgREST schema-cache miss for `issue_tournament_helper_token_multi`, missing `field_ids` in exchange/resolve SQL, unpatched mutation field-scope.

## Fix summary

1. Overview: **one** shared `LiveAutoRefresh` (`data-helper-overview-live`)  
2. `HelperFieldBoard` `chrome="overview-card"`: no per-card LiveAutoRefresh, no per-card 30s refresh interval  
3. Defensive `helperFieldIdsFromPayload` / case-insensitive membership  
4. Reveal returns full `fieldIds` (join embed)  
5. Revalidate `/helper/uebersicht` after helper mutations  
6. Isolated Playwright: 2-field admin → overview → detail → revoke (`e2e/release-7-1-control.spec.ts`)

## Freigabe / limits

- No productive helper tokens created by this worker  
- No productive match start/end/reset  
- No new migration applied  
- U8 / U14 corrections untouched  

## Status

Await CI + Owner re-acceptance on new Exact HEAD / Preview.
