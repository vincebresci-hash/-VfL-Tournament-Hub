# Release 7.1 – Security

Stand: 2026-12-06  
Status: **Implementiert + Runtime-Gates (isoliert) PASS** — Prod-Apply weiter gesperrt

## Ergebnis

- Helper-Zugang: Hash-only, TTL, revoke/renew/disable-all, Session-Cookie, URL-Strip
- Keine Service-Role im Browser; kein Anon-Write auf Match-/Control-Tabellen (**PG Runtime PASS**)
- Interim-Scores zählen nie als Official Results (**PG Runtime PASS**)
- Completed-/Archive-Locks auf Mutationspfaden; Reopen reaktiviert revoked **nicht** (**PG Runtime PASS**)
- Audience-Isolation für Live-Messages (**PG Runtime PASS**)
- Audit ohne Tokens/PII (Contract + Audit-Inserts in RPCs)
- Rate-Limit + CSRF auf Helper-Exchange (Contract / App)
- **G5 Result-Reset:** nur `results.manage`; Helper ohne Reset-RPC; Confirm; Completed-Lock; `row_version`; Audit `result.reset.*`

## Bedrohungsmodell (Kurz)

| Bedrohung | Gegenmaßnahme | Nachweis |
|-----------|---------------|----------|
| Token leak in Logs/Referrer | Strip URL; HttpOnly Cookie; kein Token in Audit | Contract |
| Anon schreibt Scores | Keine Table Grants; nur RPC/Server Action | **PG Runtime** |
| Cross-field Helper | Session an `field_id`; RPC prüft Match.field_id | **PG Runtime** |
| Interim als Tabelle | Standings/KO nur Official-Spalten | Sim + **PG Runtime** |
| Stale Finish Race | `row_version` + atomare Finish-RPC | **PG Concurrency** |
| Internal Message Leak | RLS + Public Query Whitelist | **PG Runtime** |
| Completed Tournament Edit | Trigger + `assert_tournament_editable_for_control` | **PG Runtime** |
| Reopen reaktiviert revoked | `revoked_at` bleibt; Exchange abgelehnt | **PG Runtime** |
| Preview = Prod-DB | Keine mutierenden 7.1-Tests / kein Schema-Apply auf Preview | Abnahme-Policy |
| Helper/Stale Client schreibt nach Reset | Reset nur Admin-RPC + row_version CAS | Contract + Migration |

## Token-Vertrag

1. Plaintext nur einmal bei Issue — nie DB  
2. DB: `token_hash` SHA-256 hex length 64  
3. Expire server-side  
4. Revoke setzt `revoked_at` (+ Sessions)  
5. Disable-all: alle Tokens + Sessions des Turniers  
6. Renew = Rotate (neues Secret)

## Test-Gates (Security) – Stand Phase F

| Gate | Art | Ergebnis |
|------|-----|----------|
| Hash-only / strip URL / interim≠official | Contract | PASS |
| Anon cannot update matches / select tokens / see helper messages | **PG Runtime** | PASS |
| Doppelter Finish / concurrent score / revoke+score | **PG Runtime** | PASS |
| Helper out-of-scope / revoked / completed lock | **PG Runtime** (+ E2E CI) | PASS |
| Service-role strings im Client-Bundle | Contract (`rg` auf `.next/static`) | PASS |

## Preview / Prod

- Prod-Projekt: `ogopebvpojuvheimzged` — **keine** 7.1-Migration ohne Freigabe  
- Vercel Preview: SSO; teilt voraussichtlich Prod-Env → **keine** mutierenden 7.1-Tests dort  
- Owner-Abnahme Runtime: isolierte GHA (disposable PG17 + local Supabase E2E)

## Backup / Prod

Vor Prod-Migration (nach Freigabe): bestehendes Supabase-Backup/Preflight analog Release 7.0. **Jetzt:** keine Prod-Migration.
