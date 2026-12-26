# Production Preflight – Release 7.1.2 Candidate B

Stand: 2026-12-26 23:10 Europe/Berlin  
CI-proven SHA: `57e49ef68c3f5ac2be01b2fe09b46af306ea7bc6`  
**No merge. No productive migration. No production deploy. No productive writes.**  
Wait for separate Owner freigabe.

## Gate

**CANDIDATE B – FINAL PRODUCTION GATE – BLOCKED**

## Production (read-only)

| Item | Value |
|---|---|
| origin/main | `dcbacfc65300394947559625533e558f5d613aeb` |
| Production deploy | `8468525627` |
| Remote migration tip | `20261210150000` |
| Candidate B RPCs | absent |
| DB live/paused | 0 |
| Backup | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-hotfix-r712-final-preflight-202612261942189.dump` |
| Backup SHA-256 | `4F7F0145A803DD772DA9AE44DB0B19D7EB559F7C88ED23A07DD760C3C5AF3D2A` |
| Backup size | 1310654 bytes · re-verified 2026-12-26 22:55 |
| Preview | deploy `8869907244` · SSO |

Query path: `npx supabase db query --remote --read-only`. Artifact: `artifacts/final-preflight/candidate-b-scan.json`. Re-scan 23:10 confirmed tip, RPC absence, and U9 morning state.

## Tomorrow 2026-12-27 (read-only)

| Tournament | Settings | Matches | Completed | Live/paused |
|---|---|---|---|---|
| U15 Kreissparkassen Next Generation Cup | 9 min + 1 min break | 30 scheduled | 0 | 0 |
| U9 Attinger Cup vormittags | **8 min + 2 min break** | 24 matches, all duration 8 | **4** (09:00–09:30) | 0 |
| U9 Attinger Cup nachmittags | 9 min + 1 min break | 24 scheduled; group 8 / KO 9 | 0 | 0 |
| U14 Kreissparkassen Next Generation Cup | 9 min + 1 min break | 30 scheduled | 0 | 0 |

U9 vormittags: four group matches were started and finished on 2026-12-26 around 21:43–21:47 Europe/Berlin (scores 1–0, 0–0, 0–0, 0–0). Candidate B does not write durations, breaks, kickoffs or results. The separate 9+1 morning correction is **not** present (`match_duration_minutes=8`, `break_minutes=2`). This release must not overwrite a later Owner correction.

## CI / E2E

| Check | Result |
|---|---|
| Champions League Tests `52014442125` | success |
| Disposable PostgreSQL 17 | PASS 279 / FAIL 0 / SKIPPED 0 |
| Inbox SQL `52014442108` | success |
| Release 7.0 E2E `52014442132` | success; both B migrations applied |
| Vercel Preview `8869907244` | success |

## BLOCKED items

1. U9 vormittags already has 4 completed matches before tournament day. Reset only with Owner freigabe.
2. U9 vormittags is still 8+2, not the separate 9+1 correction.
3. Helper KO assign UI on Preview sits behind Vercel SSO. Helper service remains fail-closed unless Preview already has its own service-role config. Production secrets were not copied. `VFL_MODULE_F_WRITES` stays off until Owner freigabe.
4. Productive migration, merge and deploy remain blocked until Owner freigabe.

## Rollback plan (not executed)

See [MIGRATION-CANDIDATE-B.md](./MIGRATION-CANDIDATE-B.md) and [ROLLBACK.md](./ROLLBACK.md).
