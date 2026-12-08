# Release 7.1.1 Hotfix – Session-Bind Migration Apply Log

**Freigabe:** bedingt, ausschließlich `20261208190000_helper_token_session_bind.sql`  
**Constraints:** kein Merge · kein Prod-Deploy · keine weiteren Migrationen · keine U7/U15 Auto-Resets · kein 7.1.2  
**Shared DB:** Preview≡Production `ogopebvpojuvheimzged`

---

## Phase 1 – Absicherung · **PASS**

| Check | Ergebnis |
|---|---|
| Remote tip before | `20261208160000` (Reset) local=remote |
| Reset-Migration verify | **PASS** (nicht erneut) |
| Prepared ≡ Migration SHA-256 | `FE779C9445BA99138764F8CE105F185B96EBBDE4349B4E45914EBCC4DA511982` |
| SQL scope | nur `CREATE OR REPLACE` exchange/resolve + REVOKE/GRANT EXECUTE/COMMENT |
| Tabellen-Grants | **keine** |
| Native logical dump | **PASS** |
| Dump path | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-hotfix-session-bind-20261208-214239.dump` |
| Bytes / SHA-256 | **1 313 682** · `AFAB57BFB53C6748D8E3945C5FEA71F3007B511EC7FDEDC28543A6E3A4B76DC8` |
| `pg_restore -l` | **PASS** · TOC 933 · TABLE DATA 46 |
| Tool | native `pg_dump` 17.11 custom · `--role=postgres` · `--schema=public` · kein Docker |
| Disposable PG17 | **PASS** 205/205 (inkl. Session-Bind + Extra-Time isolated) |
| `db push --dry-run` | würde **nur** `20261208190000_helper_token_session_bind.sql` pushen |
| Rollback SQL | `ROLLBACK-20261208190000_helper_token_session_bind.sql` (Bodies aus `…121000`) |

### Pre-Apply Inventory

tournaments 31 · matches 559 (live 2 / paused 1 / scheduled 485 / completed 72) · helper_tokens 15 (active 5) · helper_sessions 21 (active 10)  
U7 `5203f734-…` paused 0:0 · U15 `f7b57dbf-…` live 0:0

---

## Phase 2 – Migration · **PASS**

| Step | Ergebnis |
|---|---|
| Command | `supabase db push --remote --yes` |
| Applied | **nur** `20261208190000_helper_token_session_bind.sql` |
| Exit | 0 |
| Remote history | `local=20261208190000` · `remote=20261208190000` |
| exchange binds `token.expires_at` | **true** |
| resolve returns `token_expires_at` | **true** |
| Grants exchange/resolve | anon **f** · authenticated **f** · service_role **t** |
| SECURITY DEFINER / search_path | **t** / `{search_path=public}` |
| service_role table grants helper_* | **keine** (leere Grant-Liste) |
| helper_reset / admin reset RPCs | unverändert (Signaturen + Grants wie vor Apply) |
| Inventory after | **identisch** (31 / 559 / live 2 / paused 1 / scheduled 485 / completed 72 / tokens 15 / sessions 21) |
| U7/U15 fingerprints | **unverändert** (kein Auto-Reset) |

**Shared-DB-Hinweis:** Preview und Production teilen `ogopebvpojuvheimzged`. Neue RPC-Bodies sind sofort aktiv; Argument-Signaturen unverändert; Rückgabefelder additiv → laufende Prod-App ohne Deploy bleibt kompatibel.

---

## Phase 2b – Zugangstests

| Test | Ergebnis |
|---|---|
| Isoliert PG Session-Bind (Bind / Re-Exchange / Expired / keine Table-Grants) | **PASS** (Suite 205/205) |
| Mehrfach-Exchange ohne Consume (Code + PG) | **PASS** |
| Browser Multi-Device / Idle / QR / Sperre auf Preview | **OWNER-PENDING** (nach Immutable Preview / SSO) |

Keine produktiven Testdaten angelegt (außerhalb Freigabe).
