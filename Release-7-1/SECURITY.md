# Release 7.1 – Security

Stand: 2026-03-05  
Status: **Design + Gates geplant** (Implementierung Phasen B–F)

## Ergebnis (Zielzustand)

- Helper-Zugang: Hash-only, TTL, revoke/renew/disable-all, Session-Cookie, URL-Strip
- Keine Service-Role im Browser; kein Anon-Write auf Match-/Control-Tabellen
- Interim-Scores zählen nie als Official Results
- Completed-/Archive-Locks auf allen neuen Mutationspfaden
- Audience-Isolation für Live-Messages
- Audit ohne Tokens/PII
- Rate-Limit + CSRF auf Helper-Exchange und Helper-Mutations

## Bedrohungsmodell (Kurz)

| Bedrohung | Gegenmaßnahme |
|-----------|---------------|
| Token leak in Logs/Referrer | Strip URL nach Exchange; HttpOnly Cookie; kein Token in Audit |
| Anon schreibt Scores | Keine Table Grants; nur RPC/Server Action mit Session |
| Cross-field Helper | Session an `field_id` gebunden; RPC prüft Match.field_id |
| Interim als Tabelle | Standings/KO lesen nur Official-Spalten; Contract-Tests |
| Stale Finish Race | `row_version` + atomare Finish-RPC |
| Internal Message Leak | RLS + Public Query Whitelist + Realtime Filter Tests |
| Completed Tournament Edit | Trigger + App requireEditable + RPC guards |
| Reopen reaktiviert revoked | Explizite Semantik: revoked bleibt revoked; neue Tokens nötig |
| CSRF | SameSite Cookie + Origin/CSRF token auf Mutations |
| Rate abuse | IP+token bucket auf Exchange; Session rate auf score updates |

## Token-Vertrag

1. Plaintext nur einmal bei Issue (QR/Link/Print) — nie DB
2. DB: `token_hash` SHA-256 hex length 64 (Reuse `hashSecureAccessToken`)
3. Timing-safe compare
4. Expire enforced server-side
5. Revoke sets `revoked_at`; Sessions der Token-ID ebenfalls revoked
6. Disable-all: alle Tokens + Sessions des Turniers
7. Renew = Rotate (neues Secret) empfohlen

## RBAC

Bestehende Permissions wiederverwenden (`schedule.manage`, `results.manage`, `tournaments.manage`). Keine neuen öffentlichen Anon-Policies für Writes. Optional spätere Permission `control.manage` nur wenn nötig — Default: reuse.

## Secrets

- Keine `.env` in Git
- Helper Cookie Secret: bestehende App-Secret-Infra / `AUTH`-nahe Server-Env (nicht committen)
- Docs/STATUS: keine Prod-Keys, keine Plaintext-Tokens

## Test-Gates (Security)

- Unit: hash-only storage, strip URL, interim≠official, audience filter
- PG/RLS: anon cannot update matches; anon cannot select helper tokens; public messages only
- Concurrency: doppelter Finish idempotent / second fails cleanly
- Playwright: Helper out-of-scope field blocked; revoked token rejected; completed lock

## Backup / Prod

Vor Prod-Migration (nach Freigabe): bestehendes Supabase-Backup/Preflight analog Release 7.0. **Jetzt:** keine Prod-Migration.
