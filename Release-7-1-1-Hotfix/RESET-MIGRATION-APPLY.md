# Release 7.1.1 Hotfix – Reset-Migration Apply Log

**Freigabe:** bedingt, ausschließlich `20261208160000_release_7_1_1_helper_reset_live_match.sql`  
**Constraints:** kein Merge · kein Prod-Deploy · keine weiteren Migrationen · keine U7/U15 Auto-Resets · kein 7.1.2

---

## Phase 1 – Absicherung · **PASS**

| Check | Ergebnis |
|---|---|
| Native logical dump | **PASS** |
| Dump path | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-hotfix-reset-mig-20261208-183522.dump` |
| Bytes / SHA-256 | **1 306 574** · `8F114CD3C2EAC8EE8A3F6770492EB2189E315FFA2219DFB91B74304615C5CC97` |
| `pg_restore -l` | **PASS** · TOC 930 · TABLE DATA 46 |
| Tool | native `pg_dump` 17.11 custom · `--role=postgres` · `--schema=public` · kein Docker |
| Physical Pro backup latest | `2496737812` @ `2026-12-08T04:01:32.388Z` · COMPLETED · PITR false |
| Remote pending before | **nur** `20261208160000` |
| `db push --dry-run` | würde **nur** diese eine Datei pushen |
| SQL scope | nur Function + REVOKE/GRANT/COMMENT |
| Migration file SHA-256 | `47E98E223DC466EE99C7531C359918538580F821349ED9B7193AD1F2AD3E8DD3` |
| Rollback | `DROP FUNCTION IF EXISTS public.helper_reset_live_match_to_unplayed(text, uuid, integer);` |

### Pre-Apply Inventory

tournaments 25 · matches 460 (live 2 / scheduled 458 / completed 0) · fields 23 · groups 19 · partners 14 · external 56  
U7/U15 live fingerprints intact · RPC probe PGRST202

---

## Phase 2 – Migration · **PASS**

| Step | Ergebnis |
|---|---|
| Command | `supabase db push --remote --yes` |
| Applied | **nur** `20261208160000_release_7_1_1_helper_reset_live_match.sql` |
| Exit | 0 |
| Remote history | `local=20261208160000` · `remote=20261208160000` |
| RPC exists | **true** |
| Grants | anon **f** · authenticated **f** · service_role **t** |
| SECURITY DEFINER / search_path | **t** / `{search_path=public}` |
| Anon RPC probe after | **42501** permission denied (Function sichtbar, EXECUTE gesperrt) |
| Inventory after | **identisch** (25 / 460 / live 2 / scheduled 458) |
| U7/U15 fingerprints | **unverändert** (kein Auto-Reset) |
| Prod smoke | `/` `/turniere` `/admin/login` → **200** |

**Shared-DB-Hinweis:** Preview und Production teilen `ogopebvpojuvheimzged`. Die Function ist auf Production-Schema sofort verfügbar; laufende Prod-App ohne Helper-Reset-Call verhält sich unverändert.

---

## Phase 3 – Reset-Abnahme vorbereiten · **PASS** (Prep)

Siehe `RESET-OWNER-ABNAHME-PREP.md`. Owner-Ausführung **OWNER-PENDING**. U7/U15 **nicht** auto-reset.

---

## Phase 4 – Abschluss · **PASS**

Siehe `RESET-MIGRATION-ABSCHLUSS.md`.

Exact HEAD `cb74b63` · Preview `dpl_HmXgQTtZFKc7sM9TnfMnBsU4iXcZ` / `2thwzyfk8` · CI **PASS** (inkl. e2e).
