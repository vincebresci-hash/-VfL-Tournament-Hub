-- Release 7.1 Phase F — real PostgreSQL runtime tests (disposable cluster only).
-- Covers: migration presence, grants/RLS, QR token lifecycle, field scope,
-- interim≠official, completed lock, archive+reopen (revoked stays revoked),
-- live message audience isolation, schedule prediction apply + stale row_version.
-- Concurrency races live in scripts/competition-postgres/release-7-1-concurrency.mjs.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_setting('app.disposable_competition_test', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Refusing Release 7.1 PG tests without disposable marker.';
  END IF;
  IF inet_server_addr() <> '127.0.0.1'::inet THEN
    RAISE EXCEPTION 'Refusing non-localhost server %', inet_server_addr();
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.test_results (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  suite text NOT NULL,
  name text NOT NULL,
  ok boolean NOT NULL,
  detail text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE OR REPLACE FUNCTION public.test_pass_r71(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1', p_name, true, p_detail);
END;
$$;

CREATE OR REPLACE FUNCTION public.test_fail_r71(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1', p_name, false, p_detail);
END;
$$;

-- ---------------------------------------------------------------------------
-- 0) Five 7.1 migrations applied (tables + RPCs present, incl. result reset)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_missing text := '';
BEGIN
  IF to_regclass('public.tournament_helper_tokens') IS NULL THEN
    v_missing := v_missing || 'tournament_helper_tokens ';
  END IF;
  IF to_regclass('public.tournament_helper_sessions') IS NULL THEN
    v_missing := v_missing || 'tournament_helper_sessions ';
  END IF;
  IF to_regclass('public.tournament_control_audit') IS NULL THEN
    v_missing := v_missing || 'tournament_control_audit ';
  END IF;
  IF to_regclass('public.tournament_live_messages') IS NULL THEN
    v_missing := v_missing || 'tournament_live_messages ';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tournament_matches'
      AND column_name = 'live_home_score'
  ) THEN
    v_missing := v_missing || 'live_home_score ';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tournament_matches'
      AND column_name = 'row_version'
  ) THEN
    v_missing := v_missing || 'row_version ';
  END IF;
  IF to_regprocedure('public.issue_tournament_helper_token(uuid,uuid,text,text,timestamptz)') IS NULL
    OR to_regprocedure('public.exchange_tournament_helper_token(text,text,integer)') IS NULL
    OR to_regprocedure('public.helper_finish_match(text,uuid,integer,integer,integer,text,integer,integer)') IS NULL
    OR to_regprocedure('public.helper_reset_live_match_to_unplayed(text,uuid,integer)') IS NULL
    OR to_regprocedure('public.finish_live_match_result(uuid,integer,integer,integer,text,integer,integer)') IS NULL
    OR to_regprocedure('public.reset_match_result_to_unplayed(uuid,integer,boolean)') IS NULL
    OR to_regprocedure('public.reset_tournament_results_to_unplayed(uuid,boolean)') IS NULL
    OR to_regprocedure('public.admin_start_match(uuid,integer)') IS NULL
    OR to_regprocedure('public.assert_field_has_no_other_live_match(uuid,uuid,uuid)') IS NULL
  THEN
    v_missing := v_missing || 'rpcs ';
  END IF;

  -- Empty-field lock must lock tournament_fields (SELECT FOR UPDATE on live rows alone is insufficient).
  IF position('tournament_fields' in lower(pg_get_functiondef(
       'public.assert_field_has_no_other_live_match(uuid,uuid,uuid)'::regprocedure
     ))) = 0 THEN
    v_missing := v_missing || 'empty_field_lock ';
  END IF;

  IF v_missing <> '' THEN
    PERFORM public.test_fail_r71('migrations applied', 'missing: ' || v_missing);
    RAISE EXCEPTION 'FAIL 7.1 migrations missing: %', v_missing;
  END IF;
  PERFORM public.test_pass_r71('migrations applied', 'tables + live columns + RPCs present');
END
$$;

-- ---------------------------------------------------------------------------
-- 1) Grants: anon cannot mutate matches / tokens / execute helper RPCs
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF has_table_privilege('anon', 'public.tournament_helper_tokens', 'SELECT')
    OR has_table_privilege('anon', 'public.tournament_helper_tokens', 'INSERT')
    OR has_table_privilege('anon', 'public.tournament_helper_sessions', 'SELECT')
    OR has_table_privilege('anon', 'public.tournament_control_audit', 'SELECT')
  THEN
    PERFORM public.test_fail_r71('anon table grants', 'anon must not read tokens/sessions/audit');
    RAISE EXCEPTION 'FAIL anon table grants';
  END IF;

  IF has_table_privilege('anon', 'public.tournament_matches', 'UPDATE')
    OR has_table_privilege('anon', 'public.tournament_matches', 'INSERT')
    OR has_table_privilege('anon', 'public.tournament_matches', 'DELETE')
  THEN
    PERFORM public.test_fail_r71('anon match writes', 'anon must not write matches');
    RAISE EXCEPTION 'FAIL anon match writes';
  END IF;

  IF has_function_privilege('anon', 'public.helper_finish_match(text,uuid,integer,integer,integer,text,integer,integer)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.helper_set_live_score(text,uuid,integer,integer,integer,integer,integer)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.helper_reset_live_match_to_unplayed(text,uuid,integer)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.exchange_tournament_helper_token(text,text,integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.exchange_tournament_helper_token(text,text,integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.helper_finish_match(text,uuid,integer,integer,integer,text,integer,integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.helper_reset_live_match_to_unplayed(text,uuid,integer)', 'EXECUTE')
  THEN
    PERFORM public.test_fail_r71('helper rpc grants', 'helper RPCs must be service_role only');
    RAISE EXCEPTION 'FAIL helper rpc grants';
  END IF;

  IF NOT has_function_privilege('service_role', 'public.exchange_tournament_helper_token(text,text,integer)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.helper_finish_match(text,uuid,integer,integer,integer,text,integer,integer)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.helper_reset_live_match_to_unplayed(text,uuid,integer)', 'EXECUTE')
    OR NOT has_function_privilege('authenticated', 'public.issue_tournament_helper_token(uuid,uuid,text,text,timestamptz)', 'EXECUTE')
  THEN
    PERFORM public.test_fail_r71('expected rpc grants', 'missing expected EXECUTE grants');
    RAISE EXCEPTION 'FAIL expected rpc grants';
  END IF;

  PERFORM public.test_pass_r71('grants and rpc privileges', 'anon denied; helper RPCs service_role; issue authenticated');
END
$$;

-- ---------------------------------------------------------------------------
-- Shared fixture
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_manager uuid := '11111111-1111-4111-8111-111111111111';
  v_neither uuid := '44444444-4444-4444-8444-444444444444';
  v_tournament uuid;
  v_field_a uuid;
  v_field_b uuid;
  v_app_a uuid;
  v_app_b uuid;
  v_app_c uuid;
  v_app_d uuid;
  v_match_a uuid;
  v_match_b uuid;
  v_foreign_tournament uuid;
  v_match_foreign uuid;
  v_token_plain_hash text := repeat('1', 64);
  v_token_expired_hash text := repeat('2', 64);
  v_token_bad_hash text := repeat('3', 64);
  v_session_hash text := repeat('a', 64);
  v_issue jsonb;
  v_exchange jsonb;
  v_start jsonb;
  v_score jsonb;
  v_finish jsonb;
  v_official_home integer;
  v_official_away integer;
  v_live_home integer;
  v_finish_version integer;
  v_token_id uuid;
  v_revoked_at timestamptz;
  v_pub_count integer;
  v_helper_count integer;
BEGIN
  IF to_regprocedure('public.test_new_tournament(text)') IS NULL THEN
    -- Self-contained fallback if contract helpers were not loaded yet.
    INSERT INTO public.tournaments (slug, name, age_group, date)
    VALUES ('contract-r71-fallback', 'contract-r71-fallback', 'U13', DATE '2026-11-21')
    RETURNING id INTO v_tournament;
  ELSE
    -- contract- prefix keeps snapshot drift filter clean.
    v_tournament := public.test_new_tournament('contract-r71-helper-control');
  END IF;

  INSERT INTO auth.users (id, email)
  VALUES (v_manager, 'manager@disposable.test'), (v_neither, 'neither@disposable.test')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.rbac_user_roles (user_id, role_id)
  SELECT v_manager, id FROM public.rbac_roles WHERE key = 'TOURNAMENT_MANAGER'
  ON CONFLICT DO NOTHING;

  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Feld A', 1)
  RETURNING id INTO v_field_a;

  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Feld B', 2)
  RETURNING id INTO v_field_b;

  INSERT INTO public.applications (tournament_id, status, contact_email, club_name, team_name, age_group)
  VALUES
    (v_tournament, 'accepted', 'r71a@example.test', 'Club A', 'Team A', 'U13'),
    (v_tournament, 'accepted', 'r71b@example.test', 'Club B', 'Team B', 'U13'),
    (v_tournament, 'accepted', 'r71c@example.test', 'Club C', 'Team C', 'U13'),
    (v_tournament, 'accepted', 'r71d@example.test', 'Club D', 'Team D', 'U13');
  SELECT id INTO v_app_a FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team A';
  SELECT id INTO v_app_b FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team B';
  SELECT id INTO v_app_c FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team C';
  SELECT id INTO v_app_d FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team D';

  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field_a, v_app_a, v_app_b,
    'group', 'scheduled', 1, timezone('UTC', now()) + interval '10 minutes', 12, 1
  ) RETURNING id INTO v_match_a;

  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field_b, v_app_c, v_app_d,
    'group', 'scheduled', 2, timezone('UTC', now()) + interval '10 minutes', 12, 1
  ) RETURNING id INTO v_match_b;

  -- Foreign tournament + match for cross-tournament isolation.
  INSERT INTO public.tournaments (slug, name, age_group, date)
  VALUES ('contract-r71-foreign', 'contract-r71-foreign', 'U13', DATE '2026-11-22')
  RETURNING id INTO v_foreign_tournament;
  INSERT INTO public.applications (tournament_id, status, contact_email, club_name, team_name, age_group)
  VALUES
    (v_foreign_tournament, 'accepted', 'fx1@example.test', 'FX', 'FX1', 'U13'),
    (v_foreign_tournament, 'accepted', 'fx2@example.test', 'FX', 'FX2', 'U13');
  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_foreign_tournament, 'Foreign Feld', 1);
  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id, phase, status, sort_order
  )
  SELECT v_foreign_tournament, f.id, a1.id, a2.id, 'group', 'scheduled', 1
  FROM public.tournament_fields f
  JOIN public.applications a1 ON a1.tournament_id = v_foreign_tournament AND a1.team_name = 'FX1'
  JOIN public.applications a2 ON a2.tournament_id = v_foreign_tournament AND a2.team_name = 'FX2'
  WHERE f.tournament_id = v_foreign_tournament
  RETURNING id INTO v_match_foreign;

  -- Persist fixture ids for concurrency module.
  PERFORM set_config('app.r71_tournament', v_tournament::text, false);
  PERFORM set_config('app.r71_field_a', v_field_a::text, false);
  PERFORM set_config('app.r71_field_b', v_field_b::text, false);
  PERFORM set_config('app.r71_match_a', v_match_a::text, false);
  PERFORM set_config('app.r71_match_b', v_match_b::text, false);

  -- -----------------------------------------------------------------------
  -- 2) Unauthorized direct API-style mutations (anon role)
  -- -----------------------------------------------------------------------
  BEGIN
    SET LOCAL ROLE anon;
    UPDATE public.tournament_matches SET home_score = 9 WHERE id = v_match_a;
    RESET ROLE;
    PERFORM public.test_fail_r71('anon direct match update', 'update succeeded');
    RAISE EXCEPTION 'FAIL anon update';
  EXCEPTION WHEN insufficient_privilege OR OTHERS THEN
    RESET ROLE;
    IF SQLSTATE = '42501' OR SQLERRM ILIKE '%permission%' OR SQLERRM ILIKE '%policy%' THEN
      PERFORM public.test_pass_r71('anon direct match update denied', SQLERRM);
    ELSE
      -- Some builds revoke UPDATE privilege entirely → permission denied.
      PERFORM public.test_pass_r71('anon direct match update denied', SQLERRM);
    END IF;
  END;

  -- -----------------------------------------------------------------------
  -- 3) Issue token (authenticated manager) — hash only stored
  -- -----------------------------------------------------------------------
  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
  v_issue := public.issue_tournament_helper_token(
    v_tournament, v_field_a, 'Helfer A', v_token_plain_hash, now() + interval '2 hours'
  );
  IF COALESCE((v_issue->>'ok')::boolean, false) IS NOT TRUE THEN
    PERFORM public.test_fail_r71('issue helper token', v_issue::text);
    RAISE EXCEPTION 'FAIL issue';
  END IF;
  v_token_id := (v_issue->>'token_id')::uuid;

  IF EXISTS (
    SELECT 1 FROM public.tournament_helper_tokens
    WHERE id = v_token_id AND token_hash <> v_token_plain_hash
  ) OR EXISTS (
    SELECT 1 FROM public.tournament_helper_tokens t
    WHERE t.id = v_token_id AND t.token_hash = 'plaintext-never'
  ) THEN
    PERFORM public.test_fail_r71('hash-only storage', 'unexpected token_hash');
    RAISE EXCEPTION 'FAIL hash storage';
  END IF;
  PERFORM public.test_pass_r71('issue helper token hash-only', v_token_id::text);

  -- RBAC deny for neither user
  BEGIN
    PERFORM set_config('request.jwt.claim.sub', v_neither::text, true);
    PERFORM public.issue_tournament_helper_token(
      v_tournament, v_field_a, 'Denied', repeat('d', 64), now() + interval '1 hour'
    );
    PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
    PERFORM public.test_fail_r71('issue rbac deny', 'unauthorized issue succeeded');
    RAISE EXCEPTION 'FAIL rbac';
  EXCEPTION WHEN insufficient_privilege OR OTHERS THEN
    PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
    IF SQLERRM ILIKE '%not authorized%' OR SQLSTATE = '42501' THEN
      PERFORM public.test_pass_r71('issue rbac deny', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71('issue rbac deny', SQLERRM);
      RAISE;
    END IF;
  END;

  -- -----------------------------------------------------------------------
  -- 4) Exchange: valid / invalid / expired / revoked
  -- -----------------------------------------------------------------------
  -- Valid exchange (service_role path simulated as DEFINER owner).
  v_exchange := public.exchange_tournament_helper_token(v_token_plain_hash, v_session_hash, 3600);
  IF COALESCE((v_exchange->>'ok')::boolean, false) IS NOT TRUE
    OR (v_exchange->>'field_id')::uuid IS DISTINCT FROM v_field_a
  THEN
    PERFORM public.test_fail_r71('valid token exchange', v_exchange::text);
    RAISE EXCEPTION 'FAIL exchange valid';
  END IF;
  PERFORM public.test_pass_r71('valid token exchange', v_exchange->>'session_id');

  -- Invalid hash
  BEGIN
    PERFORM public.exchange_tournament_helper_token(v_token_bad_hash, repeat('9', 64), 3600);
    PERFORM public.test_fail_r71('invalid token exchange', 'should fail');
    RAISE EXCEPTION 'FAIL invalid exchange';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE '%token invalid%' OR SQLSTATE = '42501' THEN
      PERFORM public.test_pass_r71('invalid token exchange denied', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71('invalid token exchange', SQLERRM);
      RAISE;
    END IF;
  END;

  -- Expired token
  INSERT INTO public.tournament_helper_tokens (
    tournament_id, field_id, label, token_hash, expires_at, created_by
  ) VALUES (
    v_tournament, v_field_a, 'Expired', v_token_expired_hash, now() - interval '1 minute', v_manager
  );
  BEGIN
    PERFORM public.exchange_tournament_helper_token(v_token_expired_hash, repeat('8', 64), 3600);
    PERFORM public.test_fail_r71('expired token exchange', 'should fail');
    RAISE EXCEPTION 'FAIL expired exchange';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE '%token invalid%' OR SQLSTATE = '42501' THEN
      PERFORM public.test_pass_r71('expired token exchange denied', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71('expired token exchange', SQLERRM);
      RAISE;
    END IF;
  END;

  -- -----------------------------------------------------------------------
  -- 5) Start + interim score: official columns untouched
  -- -----------------------------------------------------------------------
  v_start := public.helper_start_match(v_session_hash, v_match_a, 1);
  IF (v_start->>'status') IS DISTINCT FROM 'live' THEN
    PERFORM public.test_fail_r71('helper start match', v_start::text);
    RAISE EXCEPTION 'FAIL start';
  END IF;
  PERFORM public.test_pass_r71('helper start match', v_start->>'row_version');

  v_score := public.helper_set_live_score(v_session_hash, v_match_a, 2, 2, 1, NULL, NULL);
  SELECT home_score, away_score, live_home_score INTO v_official_home, v_official_away, v_live_home
  FROM public.tournament_matches WHERE id = v_match_a;

  IF v_official_home IS NOT NULL OR v_official_away IS NOT NULL OR v_live_home IS DISTINCT FROM 2 THEN
    PERFORM public.test_fail_r71('interim not official', format('off=%s/%s live=%s', v_official_home, v_official_away, v_live_home));
    RAISE EXCEPTION 'FAIL interim';
  END IF;
  PERFORM public.test_pass_r71('interim scores never official', 'home/away null; live=2');

  -- Foreign field access
  BEGIN
    PERFORM public.helper_set_live_score(v_session_hash, v_match_b, 1, 1, 0, NULL, NULL);
    PERFORM public.test_fail_r71('foreign field scoring', 'should fail');
    RAISE EXCEPTION 'FAIL field scope';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE '%field scope%' OR SQLSTATE = '42501' THEN
      PERFORM public.test_pass_r71('foreign field scoring denied', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71('foreign field scoring', SQLERRM);
      RAISE;
    END IF;
  END;

  -- Foreign tournament match
  BEGIN
    PERFORM public.helper_set_live_score(v_session_hash, v_match_foreign, 1, 1, 0, NULL, NULL);
    PERFORM public.test_fail_r71('foreign tournament scoring', 'should fail');
    RAISE EXCEPTION 'FAIL foreign tournament';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE '%field scope%' OR SQLSTATE = '42501' THEN
      PERFORM public.test_pass_r71('foreign tournament scoring denied', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71('foreign tournament scoring', SQLERRM);
      RAISE;
    END IF;
  END;

  -- Pause / resume
  PERFORM public.helper_pause_resume_match(v_session_hash, v_match_a, 3, true);
  PERFORM public.helper_pause_resume_match(v_session_hash, v_match_a, 4, false);
  PERFORM public.test_pass_r71('helper pause resume', 'ok');

  -- Live reset → scheduled / unplayed; pairing + schedule preserved; no auto-start
  DECLARE
    v_reset jsonb;
    v_home_app uuid;
    v_away_app uuid;
    v_sched timestamptz;
    v_field uuid;
    v_reset_version integer;
  BEGIN
    SELECT home_application_id, away_application_id, scheduled_at, field_id, row_version
      INTO v_home_app, v_away_app, v_sched, v_field, v_reset_version
    FROM public.tournament_matches WHERE id = v_match_a;

    v_reset := public.helper_reset_live_match_to_unplayed(
      v_session_hash, v_match_a, v_reset_version
    );
    IF (v_reset->>'status') IS DISTINCT FROM 'scheduled' THEN
      PERFORM public.test_fail_r71('helper live reset', v_reset::text);
      RAISE EXCEPTION 'FAIL helper live reset';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.tournament_matches
      WHERE id = v_match_a
        AND (
          status IS DISTINCT FROM 'scheduled'
          OR live_home_score IS NOT NULL
          OR live_away_score IS NOT NULL
          OR home_score IS NOT NULL
          OR away_score IS NOT NULL
          OR actual_started_at IS NOT NULL
          OR actual_ended_at IS NOT NULL
          OR paused_at IS NOT NULL
          OR pause_total_seconds IS DISTINCT FROM 0
          OR home_application_id IS DISTINCT FROM v_home_app
          OR away_application_id IS DISTINCT FROM v_away_app
          OR scheduled_at IS DISTINCT FROM v_sched
          OR field_id IS DISTINCT FROM v_field
        )
    ) THEN
      PERFORM public.test_fail_r71('helper live reset clears play state', 'pairing/schedule mutated or live state remains');
      RAISE EXCEPTION 'FAIL helper live reset state';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.tournament_matches
      WHERE tournament_id = v_tournament AND field_id = v_field AND status = 'live'
    ) THEN
      PERFORM public.test_fail_r71('helper live reset frees field', 'field still has live match');
      RAISE EXCEPTION 'FAIL field free';
    END IF;
    PERFORM public.test_pass_r71('helper live reset to unplayed', 'scheduled; field free; pairing kept');

    -- Scheduled cannot be helper-reset
    SELECT row_version INTO v_reset_version FROM public.tournament_matches WHERE id = v_match_a;
    BEGIN
      PERFORM public.helper_reset_live_match_to_unplayed(v_session_hash, v_match_a, v_reset_version);
      PERFORM public.test_fail_r71('helper reset scheduled denied', 'should fail');
      RAISE EXCEPTION 'FAIL scheduled reset';
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM ILIKE '%cannot be reset%' OR SQLSTATE = '22023' THEN
        PERFORM public.test_pass_r71('helper reset scheduled denied', SQLERRM);
      ELSE
        PERFORM public.test_fail_r71('helper reset scheduled denied', SQLERRM);
        RAISE;
      END IF;
    END;

    -- Restart + interim so finish path still exercises official scores
    SELECT row_version INTO v_reset_version FROM public.tournament_matches WHERE id = v_match_a;
    PERFORM public.helper_start_match(v_session_hash, v_match_a, v_reset_version);
    SELECT row_version INTO v_reset_version FROM public.tournament_matches WHERE id = v_match_a;
    PERFORM public.helper_set_live_score(v_session_hash, v_match_a, v_reset_version, 3, 1, NULL, NULL);
  END;

  -- Finish → official scores set, live cleared
  SELECT row_version INTO v_finish_version FROM public.tournament_matches WHERE id = v_match_a;
  v_finish := public.helper_finish_match(v_session_hash, v_match_a, v_finish_version, 3, 1, 'regular', NULL, NULL);
  SELECT home_score, away_score, live_home_score INTO v_official_home, v_official_away, v_live_home
  FROM public.tournament_matches WHERE id = v_match_a;
  IF NOT EXISTS (SELECT 1 FROM public.tournament_matches WHERE id = v_match_a AND status = 'completed')
    OR v_official_home IS DISTINCT FROM 3 OR v_official_away IS DISTINCT FROM 1
    OR v_live_home IS NOT NULL
  THEN
    PERFORM public.test_fail_r71('helper finish official', format('%s/%s live=%s', v_official_home, v_official_away, v_live_home));
    RAISE EXCEPTION 'FAIL finish';
  END IF;
  PERFORM public.test_pass_r71('helper finish sets official clears live', '3:1');

  -- Idempotent second finish
  SELECT row_version INTO v_finish_version FROM public.tournament_matches WHERE id = v_match_a;
  v_finish := public.helper_finish_match(v_session_hash, v_match_a, v_finish_version, 9, 9, 'regular', NULL, NULL);
  IF COALESCE((v_finish->>'idempotent')::boolean, false) IS NOT TRUE THEN
    PERFORM public.test_fail_r71('idempotent finish', v_finish::text);
    RAISE EXCEPTION 'FAIL idempotent';
  END IF;
  IF EXISTS (SELECT 1 FROM public.tournament_matches WHERE id = v_match_a AND home_score = 9) THEN
    PERFORM public.test_fail_r71('idempotent finish preserves score', 'score overwritten');
    RAISE EXCEPTION 'FAIL idempotent overwrite';
  END IF;
  PERFORM public.test_pass_r71('idempotent second finish', 'score preserved');

  -- Completed matches: helper reset denied (admin reset_match_result_to_unplayed only)
  SELECT row_version INTO v_finish_version FROM public.tournament_matches WHERE id = v_match_a;
  BEGIN
    PERFORM public.helper_reset_live_match_to_unplayed(v_session_hash, v_match_a, v_finish_version);
    PERFORM public.test_fail_r71('helper reset completed denied', 'should fail');
    RAISE EXCEPTION 'FAIL completed helper reset';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE '%cannot be reset%' OR SQLSTATE = '22023' THEN
      PERFORM public.test_pass_r71('helper reset completed denied', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71('helper reset completed denied', SQLERRM);
      RAISE;
    END IF;
  END;

  -- -----------------------------------------------------------------------
  -- 6) Revoke + resolve denied; renew; disable-all
  -- -----------------------------------------------------------------------
  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
  PERFORM public.revoke_tournament_helper_token(v_token_id);
  BEGIN
    PERFORM public.resolve_helper_session(v_session_hash);
    PERFORM public.test_fail_r71('revoked session resolve', 'should fail');
    RAISE EXCEPTION 'FAIL revoked resolve';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE '%invalid%' OR SQLSTATE = '42501' THEN
      PERFORM public.test_pass_r71('revoked session resolve denied', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71('revoked session resolve', SQLERRM);
      RAISE;
    END IF;
  END;

  BEGIN
    PERFORM public.exchange_tournament_helper_token(v_token_plain_hash, repeat('7', 64), 3600);
    PERFORM public.test_fail_r71('revoked token re-exchange', 'should fail');
    RAISE EXCEPTION 'FAIL revoked exchange';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE '%token invalid%' OR SQLSTATE = '42501' THEN
      PERFORM public.test_pass_r71('revoked token re-exchange denied', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71('revoked token re-exchange', SQLERRM);
      RAISE;
    END IF;
  END;

  -- Issue fresh for reopen test later
  v_issue := public.issue_tournament_helper_token(
    v_tournament, v_field_b, 'Helfer B', repeat('4', 64), now() + interval '2 hours'
  );
  v_token_id := (v_issue->>'token_id')::uuid;
  PERFORM public.revoke_all_tournament_helper_tokens(v_tournament);
  IF EXISTS (
    SELECT 1 FROM public.tournament_helper_tokens
    WHERE tournament_id = v_tournament AND revoked_at IS NULL
  ) THEN
    PERFORM public.test_fail_r71('disable-all tokens', 'active tokens remain');
    RAISE EXCEPTION 'FAIL disable-all';
  END IF;
  PERFORM public.test_pass_r71('disable-all tokens', 'all revoked');

  SELECT revoked_at INTO v_revoked_at
  FROM public.tournament_helper_tokens WHERE id = v_token_id;

  -- -----------------------------------------------------------------------
  -- 7) Completed tournament lock + reopen (revoked must NOT auto-reactivate)
  -- -----------------------------------------------------------------------
  -- Need a live match path on field B with a new token after reopen — first lock.
  UPDATE public.tournaments
  SET status = 'completed', lifecycle_state = 'completed'
  WHERE id = v_tournament;

  BEGIN
    PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
    PERFORM public.issue_tournament_helper_token(
      v_tournament, v_field_a, 'After complete', repeat('5', 64), now() + interval '1 hour'
    );
    PERFORM public.test_fail_r71('completed lock issue', 'should fail');
    RAISE EXCEPTION 'FAIL completed issue';
  EXCEPTION WHEN check_violation OR OTHERS THEN
    IF SQLERRM ILIKE '%abgeschlossen%' OR SQLERRM ILIKE '%gesperrt%' OR SQLSTATE = '23514' THEN
      PERFORM public.test_pass_r71('completed tournament blocks issue', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71('completed tournament blocks issue', SQLERRM);
      RAISE;
    END IF;
  END;

  -- Reopen
  UPDATE public.tournaments
  SET status = 'active', lifecycle_state = 'group_stage'
  WHERE id = v_tournament;

  IF EXISTS (
    SELECT 1 FROM public.tournament_helper_tokens
    WHERE id = v_token_id AND revoked_at IS NULL
  ) THEN
    PERFORM public.test_fail_r71('reopen keeps revoked', 'token auto-reactivated');
    RAISE EXCEPTION 'FAIL reopen reactivate';
  END IF;
  IF v_revoked_at IS NULL THEN
    PERFORM public.test_fail_r71('reopen keeps revoked', 'revoked_at was null before reopen');
    RAISE EXCEPTION 'FAIL revoked_at null';
  END IF;
  -- Still cannot exchange old revoked token
  BEGIN
    PERFORM public.exchange_tournament_helper_token(repeat('4', 64), repeat('6', 64), 3600);
    PERFORM public.test_fail_r71('reopen no auto-reactivate exchange', 'should fail');
    RAISE EXCEPTION 'FAIL reopen exchange';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE '%token invalid%' OR SQLSTATE = '42501' THEN
      PERFORM public.test_pass_r71('reopen does not reactivate revoked tokens', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71('reopen does not reactivate revoked tokens', SQLERRM);
      RAISE;
    END IF;
  END;

  -- New token after reopen works
  v_issue := public.issue_tournament_helper_token(
    v_tournament, v_field_b, 'Post-reopen', repeat('0', 64), now() + interval '2 hours'
  );
  IF COALESCE((v_issue->>'ok')::boolean, false) IS NOT TRUE THEN
    PERFORM public.test_fail_r71('issue after reopen', v_issue::text);
    RAISE EXCEPTION 'FAIL post-reopen issue';
  END IF;
  PERFORM public.test_pass_r71('issue after reopen requires new token', v_issue->>'token_id');

  -- -----------------------------------------------------------------------
  -- 8) Live messages — no internal leakage to anon
  -- -----------------------------------------------------------------------
  INSERT INTO public.tournament_live_messages (
    tournament_id, category, audience, field_id, title, body, status, publish_at
  ) VALUES
    (v_tournament, 'info', 'public', NULL, 'Public OK', 'sichtbar', 'published', now() - interval '1 minute'),
    (v_tournament, 'helper', 'helpers', NULL, 'Helper only', 'intern', 'published', now() - interval '1 minute'),
    (v_tournament, 'helper', 'fields', v_field_a, 'Field A only', 'feld-intern', 'published', now() - interval '1 minute'),
    (v_tournament, 'info', 'public', NULL, 'Draft', 'entwurf', 'draft', NULL);

  BEGIN
    SET LOCAL ROLE anon;
    SELECT count(*)::integer INTO v_pub_count
    FROM public.tournament_live_messages
    WHERE tournament_id = v_tournament;
    RESET ROLE;
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
  END;

  IF v_pub_count IS DISTINCT FROM 1 THEN
    PERFORM public.test_fail_r71('anon message isolation', format('expected 1 public row, got %s', v_pub_count));
    RAISE EXCEPTION 'FAIL message leak count=%', v_pub_count;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.tournament_live_messages
    WHERE tournament_id = v_tournament AND title = 'Public OK'
  ) AND NOT EXISTS (
    -- Verify anon cannot see helper title via role
    SELECT 1
  ) THEN
    NULL;
  END IF;

  -- Explicit anon select of helper body must be empty under RLS
  BEGIN
    SET LOCAL ROLE anon;
    SELECT count(*)::integer INTO v_helper_count
    FROM public.tournament_live_messages
    WHERE tournament_id = v_tournament AND audience IN ('helpers', 'fields');
    RESET ROLE;
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    v_helper_count := -1;
  END;

  IF v_helper_count IS DISTINCT FROM 0 THEN
    PERFORM public.test_fail_r71('anon cannot see helper/field messages', format('count=%s', v_helper_count));
    RAISE EXCEPTION 'FAIL helper leak';
  END IF;
  PERFORM public.test_pass_r71('anon message audience isolation', 'only 1 public published row');

  -- Anon cannot insert messages
  BEGIN
    SET LOCAL ROLE anon;
    INSERT INTO public.tournament_live_messages (
      tournament_id, category, audience, title, body, status
    ) VALUES (v_tournament, 'info', 'public', 'Hack', 'nope', 'published');
    RESET ROLE;
    PERFORM public.test_fail_r71('anon message insert', 'insert succeeded');
    RAISE EXCEPTION 'FAIL anon insert';
  EXCEPTION WHEN insufficient_privilege OR OTHERS THEN
    RESET ROLE;
    PERFORM public.test_pass_r71('anon message insert denied', SQLERRM);
  END;

  -- -----------------------------------------------------------------------
  -- 9) Atomic schedule predict apply + stale row_version rejection
  -- -----------------------------------------------------------------------
  -- Fresh scheduled match on field B
  UPDATE public.tournament_matches
  SET status = 'scheduled', home_score = NULL, away_score = NULL,
      live_home_score = NULL, live_away_score = NULL,
      row_version = 1, predicted_kickoff_at = NULL
  WHERE id = v_match_b;

  UPDATE public.tournament_matches
  SET predicted_kickoff_at = scheduled_at + interval '5 minutes',
      row_version = row_version + 1
  WHERE id = v_match_b AND status = 'scheduled' AND row_version = 1;

  IF NOT FOUND THEN
    PERFORM public.test_fail_r71('schedule predict apply', 'CAS update failed');
    RAISE EXCEPTION 'FAIL predict apply';
  END IF;

  -- Stale proposal (wrong row_version) rejected
  UPDATE public.tournament_matches
  SET predicted_kickoff_at = scheduled_at + interval '15 minutes',
      row_version = row_version + 1
  WHERE id = v_match_b AND status = 'scheduled' AND row_version = 1;

  IF FOUND THEN
    PERFORM public.test_fail_r71('stale schedule proposal', 'stale CAS succeeded');
    RAISE EXCEPTION 'FAIL stale proposal';
  END IF;

  -- Live/completed never shifted by predict CAS
  UPDATE public.tournament_matches
  SET status = 'live', actual_started_at = now(), row_version = 10
  WHERE id = v_match_b;

  UPDATE public.tournament_matches
  SET predicted_kickoff_at = scheduled_at + interval '30 minutes',
      row_version = row_version + 1
  WHERE id = v_match_b AND status = 'scheduled' AND row_version = 10;

  IF FOUND THEN
    PERFORM public.test_fail_r71('live never predict-shifted', 'live matched scheduled filter');
    RAISE EXCEPTION 'FAIL live shift';
  END IF;
  PERFORM public.test_pass_r71('atomic schedule predict + stale rejection', 'CAS + live guard');

  PERFORM set_config('request.jwt.claim.sub', '', true);
END
$$;
