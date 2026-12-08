# Release 7.1.1 Hotfix – Extra-Time Migration Apply Log

**Freigabe:** bedingt, ausschließlich `20261208200000_helper_extra_time_period.sql`  
**Constraints:** kein Merge · kein Prod-Deploy · keine weiteren Migrationen · keine U7/U15 Auto-Resets · kein 7.1.2  
**Shared DB:** Preview≡Production `ogopebvpojuvheimzged`

---

## Phase 1 – Absicherung · PASS

| Check | Ergebnis |
|---|---|
| Remote tip before | `20261208190000` (Session-Bind) |
| Session-Bind verify | PASS (`…190000` applied) |
| Reset verify | PASS (`…160000` applied) |
| Prepared ≡ Migration SHA-256 | `096C0DD0796AE04DB278287AE0751B1039505934E622E716DCDB1B4A79468B37` |
| SQL scope | additive columns + trigger + `helper_start_extra_time` + EXECUTE grant |
| Keine pauschalen table grants | PASS |
| Native backup | PASS |
| Dump path | `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-hotfix-extra-time-20261208-224150.dump` |
| Bytes / SHA-256 | **1,315,805** · `29AD5446FE3C2AD531E4CFDE24A0AB7D90D0BB80D4237FB7D5E96816282F6D21` |
| `pg_restore -l` | PASS (TOC 935, TABLE DATA 46) |
| PG17 contract suite | PASS **205/205** |
| Dry-run push | nur `20261208200000_helper_extra_time_period.sql` |

### Pre-Apply Inventory

tournaments 31 · matches 559 (live 1 / paused 1 / scheduled 486 / completed 72) · helper_tokens 17 · helper_sessions 23  
Live-Fingerprint: U7 `5203f734-…` paused 0:0.

---

## Phase 2 – Migration · PASS

| Step | Ergebnis |
|---|---|
| Command | `supabase db push --remote --yes` |
| Applied | nur `20261208200000_helper_extra_time_period.sql` |
| Exit | 0 |
| Remote history | `local=20261208200000` · `remote=20261208200000` |
| New RPC | `helper_start_extra_time` vorhanden |
| Grants RPC | anon=f · authenticated=f · service_role=t |
| SECURITY DEFINER / search_path | true / `search_path=public` |
| Session-bind RPCs | unverändert (Signaturen + Grants) |
| Reset-RPCs | unverändert (Signaturen + Grants) |
| Tabellen-Grants auf `tournaments`/`tournament_matches` | keine neuen |
| Inventory after | unverändert (31 / 559 / live 1 / paused 1 / scheduled 486 / completed 72 / helper 17/23) |
| U7/U15 | unverändert (kein Reset, keine Ergebnisänderung) |

## Rückwärtskompatibilität

- Bestehende Prod-App kompatibel (additive Schemaänderung, bestehende RPC-Signaturen unverändert).  
- `extra_time_minutes` wurde **nicht** pauschal gesetzt.
- Keine produktiven Turnierdaten mutiert außer Schema.
