# Release 7.1.1 Hotfix – Production Preflight

Stand: 2026-12-10 · kein Merge · kein Prod-Deploy

## Verdict

**TECHNISCHER GO – FINALE OWNER-ABNAHME AUSSTEHEND**

## Exact Acceptance Pins

- Functional Exact Acceptance HEAD: `07bf31c57900a59b84dd175252c1317319703593`
- Public-live polish HEAD: `7fabd6c862c43f888854899cd61f27090409beb9`
- Immutable Preview: `https://vf-l-tournament-65lmpfo2j-briefscan-s-projects.vercel.app`
- Deployment-ID: `8454162661`
- Remote tip: `20261210150000` · Project `ogopebvpojuvheimzged`
- CI @ polish HEAD: **PASS**

## Productive changes this freigabe

1. U8 afternoon: 4 KO `scheduled_at` only (17:25–17:55 Berlin)
2. Migration `20261210150000_helper_multi_field_access` applied on `ogopebvpojuvheimzged`
3. **No further productive data changes** in the public-live layout polish

## Read-only: productive matches possibly started for testing

Artifact: `Release-7-1-1-Hotfix/artifacts/productive-live-match-inventory.json`  
Script: `scripts/release-7-1-1/_readonly-live-match-inventory.mjs` (anon/public RLS)

| Check | Result |
|---|---|
| `status = live` | **0** |
| `actual_started_at` in last 36h | **0** |
| Auto-reset | **NOT performed** (forbidden) |

Owner may still decide any manual cleanup if private/test starts are known outside public RLS visibility.

## Freigabegrenzen remaining

Kein Merge · kein Prod-Deploy · keine weiteren Migrationen/Daten · Owner-Browser-Abnahme
