# Release 7.1 – Testmatrix

Stand: 2026-12-06

## Ebenen

| Ebene | Tooling | Status Phase F |
|-------|---------|----------------|
| Contract/Unit | `node --test` + `*-checks.ts` / `test:release7-1-*` | **PASS** |
| PG/RLS Runtime | disposable PG17 `test:release7-1-pg` / `test:competition-postgres` | **PASS** (lokal + CI cl-postgres) |
| Concurrency | `scripts/competition-postgres/release-7-1-concurrency.mjs` | **PASS** |
| Playwright DTM | `e2e/release-7-1-control.spec.ts` + local Supabase in GHA | **verdrahtet** (GHA) |
| Real Browser Screenshots | E2E Artifacts `e2e/screenshots/release-7-1/` + `Release-7-1/screens/` | Harness lokal; Routen via E2E |
| Offline Sim | `test:release7-1-cl-sim` — 52 Spiele / 3 Helfer / Full-Reset-Baseline / klassisch / Bambini | **PASS** |
| Result Reset G | `test:release7-1-result-reset` + PG RPCs | **PASS** (Unit); PG nach Apply |
| Live Quali H | `test:release7-1-qualification` | **PASS** |
| Regression | `test:cl-*`, `test:release7*`, Nav, KO, Schedule | **PASS** |

## Unterscheidung Contract vs. Runtime

| Thema | Contract/Unit | PG Runtime | E2E |
|-------|---------------|------------|-----|
| HQ / Time / Conflicts / Messages Logik | ja | — | UI smoke |
| Token Issue/Exchange/Revoke | Quelltext | **ja** | UI + Cookie |
| Field-Scope / Interim≠Official | ja | **ja** | ja |
| RLS Anon | Quelltext | **ja** | — |
| Concurrent Finish/Score/Revoke | Quelltext | **ja** | — |
| Completed + Reopen (revoked bleibt) | Quelltext | **ja** | — |
| Schedule CAS / stale proposal | Apply-Plan Unit | **ja** (predict CAS) | Assistent UI |
| CL 52-Spiele / 3 Helfer | offline Sim | — | — |

## Formate

| Format | A HQ | B Score | C Time | D Conflict | E Msg | F |
|--------|------|---------|--------|------------|-------|---|
| Classic groups-knockout | x | x | x | x | x | Sim + E2E |
| Classic round-robin | x | x | x | x | x | Regression |
| Champions League 18 / 3 Felder / **52** | x | x | x | x | x | **Pflicht-Sim PASS** |
| Bambini | x | status only | x | limited | x | Sim PASS |

## Phase F – Gates

1. Typecheck / eslint / build  
2. Unit/Contract 7.1 + Regression  
3. **PG/RLS suite** (`release_7_1_helper_control.sql`)  
4. **Concurrency suite** (`release-7-1-concurrency.mjs`)  
5. Playwright DTM (`release-7-1-control.spec.ts`)  
6. CL-Sim 52 + Screenshots  
7. CI Final HEAD grün  

## Isolierung

- Playwright/Config: nur localhost; Remote-Supabase in CI verweigert  
- Disposable PG17: nur `127.0.0.1`, Marker `app.disposable_competition_test=on`  
- **Keine** mutierenden Tests gegen Prod oder Vercel Preview (Preview ≈ Prod-Supabase)  
- Scripts: `test:release7-1-all`, `test:release7-1-pg`, `test:release7-1-e2e`
