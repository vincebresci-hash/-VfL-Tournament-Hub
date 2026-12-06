# Release 7.1 – Migration & Rollback

Stand: 2026-12-06 (Final HEAD `e81e143` — Migrationen auf disposable PG17 **170/170** verifiziert, **nicht** auf Prod)

## Migrationsliste (additiv)

Exakte Dateinamen (im Repo vorhanden):

1. `supabase/migrations/20261206120000_release_7_1_match_live_control.sql` — Live-Spalten an `tournament_matches` (`live_*`, `actual_*`, `paused_at`, `pause_total_seconds`, `predicted_kickoff_at`, `row_version`) + `finish_live_match_result`
2. `supabase/migrations/20261206120500_release_7_1_control_audit.sql` — Audit-Tabelle `tournament_control_audit`
3. `supabase/migrations/20261206121000_release_7_1_helper_tokens.sql` — `tournament_helper_tokens` + `tournament_helper_sessions` + RPCs (issue/revoke/renew/exchange/resolve/helper_*)
4. `supabase/migrations/20261206122000_release_7_1_live_messages.sql` — `tournament_live_messages` (+ Constraints, Feld-Trigger, RLS, Realtime-Publication falls vorhanden)
5. `supabase/migrations/20261206123000_release_7_1_result_reset.sql` — `reset_match_result_to_unplayed`, `reset_tournament_results_to_unplayed` (Admin `results.manage`, Audit)
6. `supabase/migrations/20261206124000_release_7_1_admin_live_control.sql` — `admin_*` Live-RPCs + `assert_field_has_no_other_live_match` (v1)
7. `supabase/migrations/20261206125000_release_7_1_field_lock_empty.sql` — Empty-Field-Lock: `tournament_fields FOR UPDATE` in `assert_field_has_no_other_live_match`

Reihenfolge der Anwendung = Dateinamen-Reihenfolge (1 → 7).

## Apply Policy

| Target | Allowed |
|--------|---------|
| Local Docker / local Postgres | Yes |
| CI ephemeral DB (disposable PG17 / local Supabase) | Yes — **Phase F/L: 7.1-Migrationen inkl. Result-Reset (5) lokal/CI** |
| Vercel Preview (≈ Prod-Supabase) | **No** — keine mutierenden Apply-Tests |
| Prod `ogopebvpojuvheimzged` | **No until Freigabe** |

## Soft Rollback (bevorzugt)

1. Deploy vorherigen App-Commit (ohne 7.1 Routes/Actions)
2. Additive Spalten bleiben harmlos (NULL / unused)
3. Helper Routes disabled → Tokens nutzlos (`/helper`, `/api/helper/exchange` entfallen)
4. Alle Helfer-Zugänge in der Steuerung per „Alle deaktivieren“ widerrufen (vor dem Rollback, falls App noch erreichbar)
5. Messages zurückziehen/unpublished (Panel „Hinweise & Meldungen“) bzw. Route/Banner ausblenden; die Tabelle selbst bleibt harmlos (Anon sieht nur `public + published`)

## Hard Rollback (nur mit Freigabe + Backup)

Nur wenn Soft Rollback unzureichend und **keine** produktiven Abhängigkeiten:

```sql
-- EXAMPLE ONLY — do not run on prod without Freigabe
-- DROP TABLE IF EXISTS public.tournament_live_messages;
-- DROP FUNCTION IF EXISTS public.tournament_live_messages_check_field();
-- (Realtime: ALTER PUBLICATION supabase_realtime DROP TABLE public.tournament_live_messages; nur falls Publication existiert)
-- DROP TABLE IF EXISTS public.tournament_control_audit;
-- DROP TABLE IF EXISTS public.tournament_helper_sessions;
-- DROP TABLE IF EXISTS public.tournament_helper_tokens;
-- DROP FUNCTION IF EXISTS public.finish_live_match_result(uuid, integer, integer, integer, text, integer, integer);
-- ALTER TABLE public.tournament_matches
--   DROP COLUMN IF EXISTS live_home_score,
--   DROP COLUMN IF EXISTS live_away_score,
--   DROP COLUMN IF EXISTS live_home_penalties,
--   DROP COLUMN IF EXISTS live_away_penalties,
--   DROP COLUMN IF EXISTS actual_started_at,
--   DROP COLUMN IF EXISTS actual_ended_at,
--   DROP COLUMN IF EXISTS paused_at,
--   DROP COLUMN IF EXISTS pause_total_seconds,
--   DROP COLUMN IF EXISTS predicted_kickoff_at,
--   DROP COLUMN IF EXISTS row_version;
-- (helper_* / exchange / resolve / issue / revoke / renew / assert_* Funktionen analog droppen)
```

Hard Drop riskiert Datenverlust von während 7.1 erzeugten Control-Daten. Bevorzugt: Spalten belassen.

## Forward Fix

Bei Defekt nach Deploy: Hotfix-PR auf Feature/Main nach Prozess 7.0.x; keine destruktiven Restores ohne Freigabe.
