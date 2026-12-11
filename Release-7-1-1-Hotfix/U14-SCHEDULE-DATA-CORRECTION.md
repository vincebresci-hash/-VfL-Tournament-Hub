# Release 7.1.1 Hotfix – U14 KO `scheduled_at` Data Correction

**Freigabe:** bedingt, ausschließlich 8 U14-KO-Zeilen (`scheduled_at` Datum)  
**Constraints:** kein Merge · kein Prod-Deploy · keine Migration-Dateien · keine weiteren Datenänderungen  
**Shared DB / Project:** Preview≡Production `ogopebvpojuvheimzged`  
**Tournament:** U14 – Kreissparkassen Next Generation Cup · `82971268-89d3-4f5d-8542-b1c591aa89e3`  
**Stand:** 2026-12-09

---

## Ziel

Kalendertag der 8 KO-`scheduled_at`-Werte von **2026-10-27 → 2026-12-27** ändern, **Berlin-Anstoßuhren unverändert** lassen. Ligaphase (22) unangetastet.

---

## Phase 0 – Read-only Preflight · PASS

| Check | Ergebnis |
|---|---|
| Match count | 30 |
| KO / Liga | 8 / 22 |
| Alle KO auf 2026-10-27 | PASS |
| Alle Liga auf 2026-12-27 | PASS |
| Alle `scheduled` / keine live/paused/completed | PASS |
| Artifact | `artifacts/u14-schedule/data-correction-preflight.json` |

KO-IDs:

1. `0e4f672d-d2ed-49b6-ab30-0a540b46f582` (QF)
2. `4f8b2cb3-a451-4b00-bcc2-2608cc1d2fe7` (QF)
3. `62b551aa-875e-4714-ba68-efe042e93180` (QF)
4. `8470d975-64af-4356-bf4d-0ef10289c92b` (QF)
5. `1fb34916-3d9b-4849-8fc0-45405f21df20` (SF)
6. `bf1bb6fb-3c4f-4c27-aaab-82853f13c3d5` (SF)
7. `69386226-4193-44ea-82aa-ae53d9a85f05` (3rd)
8. `59de03f4-d1f2-4226-8f76-1342eb842a2b` (Final)

---

## Phase 1 – Native Logical Backup · PASS

| Check | Ergebnis |
|---|---|
| Path | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-hotfix-u14-ko-date-202612091827325.dump` |
| Bytes | **1,251,806** |
| SHA-256 | `757A9A45B7BC7D34D5043350F9BC05A04CFA3E77F28DF532A5F8203882FAEF68` |
| Tool | native `pg_dump` 17 custom · `--role=postgres` · `--schema=public` · session via linked `supabase db dump --remote --dry-run` |
| `pg_restore -l` | **PASS** (TOC entries 760, TABLE DATA 46) |
| Meta / TOC | `.meta.txt` · `.toc.txt` |

---

## Phase 2 – Snapshot + Rollback SQL · PASS

| Artifact | Path |
|---|---|
| 30-match JSON | workspace `Release-7-1-1-Hotfix/artifacts/u14-schedule/pre-correction-30-matches.json` (authorized worktree) |
| Rollback SQL (exact prior `scheduled_at`) | `…/rollback-u14-ko-scheduled-at.sql` |

---

## Phase 3 – Transactional Dry-Run · PASS

| Check | Ergebnis |
|---|---|
| SQL | `UPDATE … SET scheduled_at = scheduled_at + ((DATE '2026-12-27' - DATE '2026-10-27') * INTERVAL '1 day')` mit engen Filtern (tournament_id, 8 IDs, phase=knockout, status=scheduled, Berlin-Datum=2026-10-27, keine active timestamps) |
| Updated rows | **8** |
| Berlin clocks | 18:20 … 19:30 unverändert |
| Transaction | **ROLLBACK** (keine produktive Änderung in dieser Phase) |

---

## Phase 4 – Productive Apply · PASS

| Check | Ergebnis |
|---|---|
| Updated rows | **8** |
| Transaction | **COMMIT** |
| Scope | nur `scheduled_at` der 8 KO-Zeilen |

---

## Phase 5 – Post-Verify · PASS

| Count | Value |
|---|---|
| total | 30 |
| ko / league | 8 / 22 |
| ko on 2026-12-27 (Berlin) | **8** |
| ko on 2026-10-27 (Berlin) | **0** |
| league on 2026-12-27 | 22 |
| all scheduled | 30 |

| Match | Berlin date | Berlin clock |
|---|---|---|
| QF `0e4f672d-…` | 2026-12-27 | 18:20 |
| QF `4f8b2cb3-…` | 2026-12-27 | 18:30 |
| QF `62b551aa-…` | 2026-12-27 | 18:40 |
| QF `8470d975-…` | 2026-12-27 | 18:50 |
| SF `1fb34916-…` | 2026-12-27 | 19:00 |
| SF `bf1bb6fb-…` | 2026-12-27 | 19:10 |
| 3rd `69386226-…` | 2026-12-27 | 19:20 |
| Final `59de03f4-…` | 2026-12-27 | 19:30 |

---

## Explizit NICHT ausgeführt

- Merge
- Prod-Deploy / Vercel promote
- Migration-Dateien / `supabase db push`
- Änderungen an anderen Turnieren, Ligaspielen, Scores, Pairings, Tokens, Permissions oder Credentials

**STOP – Owner-Freigabe für Folgeaktionen abwarten.**
