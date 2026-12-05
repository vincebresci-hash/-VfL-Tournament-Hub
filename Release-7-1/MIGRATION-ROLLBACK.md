# Release 7.1 – Migration & Rollback

Stand: 2026-03-05

## Migrationsliste (geplant, additiv)

1. `20260305120000_release_7_1_match_live_control.sql` — Spalten an `tournament_matches`
2. `20260305121000_release_7_1_helper_tokens.sql` — Tokens + Sessions + RPCs
3. `20260305122000_release_7_1_live_messages.sql` — Messages + RLS + Realtime
4. `20260305123000_release_7_1_control_audit.sql` — Audit-Tabelle

Exact filenames may shift during implementation; this doc is updated per phase commit.

## Apply Policy

| Target | Allowed |
|--------|---------|
| Local Docker / local Postgres | Yes |
| CI ephemeral DB | Yes |
| Prod `ogopebvpojuvheimzged` | **No until Freigabe** |

## Soft Rollback (bevorzugt)

1. Deploy vorherigen App-Commit (ohne 7.1 Routes/Actions)
2. Additive Spalten bleiben harmlos (NULL / unused)
3. Helper Routes disabled → Tokens nutzlos
4. Messages unpublished / Route hidden

## Hard Rollback (nur mit Freigabe + Backup)

Nur wenn Soft Rollback unzureichend und **keine** produktiven Abhängigkeiten:

```sql
-- EXAMPLE ONLY — do not run on prod without Freigabe
-- DROP TABLE IF EXISTS public.tournament_control_audit;
-- DROP TABLE IF EXISTS public.tournament_live_messages;
-- DROP TABLE IF EXISTS public.tournament_helper_sessions;
-- DROP TABLE IF EXISTS public.tournament_helper_tokens;
-- ALTER TABLE public.tournament_matches DROP COLUMN IF EXISTS live_home_score;
-- ... remaining 7.1 columns ...
```

Hard Drop riskiert Datenverlust von während 7.1 erzeugten Control-Daten. Bevorzugt: Spalten belassen.

## Forward Fix

Bei Defekt nach Deploy: Hotfix-PR auf Feature/Main nach Prozess 7.0.x; keine destruktiven Restores ohne Freigabe.
