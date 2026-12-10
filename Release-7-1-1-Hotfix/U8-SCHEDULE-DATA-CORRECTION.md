# Release 7.1.1 Hotfix – U8 KO Kickoff Data Correction

**Freigabe:** bedingt, ausschließlich 4 U8-KO-Zeilen (`scheduled_at`)  
**Constraints:** kein Merge · kein Prod-Deploy · keine Migration in diesem Schritt · keine weiteren Daten  
**Project:** `ogopebvpojuvheimzged`  
**Tournament:** U8 – Elektro-Service Schulz Cup (nachmittags) · `6d4914a0-4b09-480d-8932-81f41a5ef9a1`  
**Stand:** 2026-12-10

---

## Ziel

Berlin-KO-Uhren: 12:15/12:25/12:35/12:45 → **17:25/17:35/17:45/17:55** (nach Gruppenende 17:10).

## Phase 0 – Inventory · PASS

24 Matches · 20 Gruppe · 4 KO · alle scheduled · 1 Feld · Gruppe 14:00–17:10 · KO exakt auf alten Zeiten · keine aktiven Matches.

## Phase 1 – Backup · PASS

| | |
|---|---|
| Dump | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-hotfix-u8-ko-kickoff-202612101516016.dump` |
| Bytes | **1,268,369** |
| SHA-256 | `8F4077B9C39DDAA807FB47A31C8EBB174A179257E6734556F1B840F6E79A6C68` |
| `pg_restore -l` | PASS (TOC 760, TABLE DATA 46) |

## Phase 2 – Snapshot / Rollback · PASS

`artifacts/u8-schedule/pre-correction-24-matches.json` · `rollback-u8-ko-scheduled-at.sql`

## Phase 3 – Dry-run · PASS

Exactly **4** rows · ROLLBACK · Artifact `dry-run-output.txt`

## Phase 4 – Apply · PASS

| ID | round | alt → neu (Berlin) |
|---|---|---|
| `1bd1122f-0d65-4755-8c64-51b574fcc4b3` | SF | 12:15 → **17:25** |
| `11bdd5ed-3fd4-48e2-9852-c0c70fc6c023` | SF | 12:25 → **17:35** |
| `07f32082-83c7-4d7f-8ed7-8ec08e195d4c` | 3rd | 12:35 → **17:45** |
| `0d32c411-859d-4f7a-b2c4-b72f167a4a42` | Final | 12:45 → **17:55** |

Predicates: tournament_id + id + phase=knockout + status=scheduled + exact old `scheduled_at` + no active timestamps. COMMIT only after count=4.

## Phase 5 – Verify · PASS

24 total · 20 group unchanged (14:00–17:10) · 4 KO on target · chrono_ok · U14 still PASS (8 KO on 2026-12-27).

## Explizit NICHT

Merge · Prod-Deploy · andere Turniere · Schedule-Regen · Pairings/Scores/Felder.
