# Release 7.1 – Testmatrix

Stand: 2026-12-06 (Owner Acceptance P1–P9)

## Ebenen

| Ebene | Tooling | Status |
|-------|---------|--------|
| Contract/Unit | `node --test` + `*-checks.ts` / `test:release7-1-*` | **PASS** |
| PG/RLS Runtime | disposable PG17 `test:release7-1-pg` | **PASS** lokal **163/163** (153 Baseline + 10 Full-Reset/Helper) |
| Result-Reset PG Runtime | `supabase/tests/release_7_1_result_reset.sql` | **PASS** |
| Concurrency | `release-7-1-concurrency.mjs` | **PASS** inkl. Full-Reset vs Helper 5×2 |
| Playwright DTM | `e2e/release-7-1-control.spec.ts` | **PASS (E2E CI)** |
| Playwright Result-Reset | `e2e/release-7-1-result-reset.spec.ts` | **PASS (E2E CI)** |
| Screenshots 360–1920 | `Release-7-1/screens/capture-screens.mjs` | Harness (admin/public/qual/KO) |
| Offline Sim 52 | `test:release7-1-cl-sim` | **PASS** (offline; kein integrierter PG-52) |
| Result Reset G Contract | `test:release7-1-result-reset` | **PASS** |
| Live Quali H | `test:release7-1-qualification` | **PASS** |

## Full-Reset vs Helper (P7)

| Case | helper_then_reset | reset_then_helper |
|------|-------------------|-------------------|
| start | PASS | PASS |
| set_live_score | PASS | PASS |
| pause | PASS | PASS |
| resume | PASS | PASS |
| finish | PASS | PASS |

## 52-Spiele-Sim

| Lauf | Status | Hinweis |
|------|--------|---------|
| Offline Node | **PASS** | Contract-Ebene, kein DB |
| Integriert PG | **nicht gelaufen** | Kein PASS beansprucht |

## Isolierung

- Playwright/Config: nur localhost; Remote-Supabase in CI verweigert  
- Disposable PG17: nur `127.0.0.1`, Marker `app.disposable_competition_test=on`  
- **Keine** mutierenden Tests gegen Prod `ogopebvpojuvheimzged` oder Vercel Preview  
