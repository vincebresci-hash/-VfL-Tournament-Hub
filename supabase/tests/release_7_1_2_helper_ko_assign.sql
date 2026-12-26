-- Release 7.1.2 Candidate B — helper KO assignment RPC (disposable cluster only).
-- Proves: both B migrations present, grants, session/field scope, times/fields
-- unchanged, idempotent retry, stale row_version rollback.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_setting('app.disposable_competition_test', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Refusing Release 7.1.2 helper KO tests without disposable marker.';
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

CREATE OR REPLACE FUNCTION public.test_pass_r712_ko(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1-2-helper-ko-assign', p_name, true, p_detail);
END;
$$;

CREATE OR REPLACE FUNCTION public.test_fail_r712_ko(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1-2-helper-ko-assign', p_name, false, p_detail);
END;
$$;

DO $$
BEGIN
  IF to_regprocedure('public.apply_knockout_control_writes(uuid,jsonb)') IS NULL
    OR to_regprocedure('public.helper_assign_knockout_participants(text,uuid,integer,uuid,uuid,uuid,uuid)') IS NULL
  THEN
    PERFORM public.test_fail_r712_ko('both B migrations', 'atomic ops or helper assign RPC missing');
    RAISE EXCEPTION 'FAIL both B migrations missing';
  END IF;
  PERFORM public.test_pass_r712_ko('both B migrations', 'atomic ops + helper assign RPCs present');
END
$$;

DO $$
DECLARE
  v_oid oid;
BEGIN
  v_oid := 'public.helper_assign_knockout_participants(text,uuid,integer,uuid,uuid,uuid,uuid)'::regprocedure;
  IF has_function_privilege('anon', v_oid, 'EXECUTE')
    OR has_function_privilege('authenticated', v_oid, 'EXECUTE')
  THEN
    PERFORM public.test_fail_r712_ko('helper assign grants', 'anon/authenticated must not execute');
    RAISE EXCEPTION 'FAIL helper assign grants';
  END IF;
  IF NOT has_function_privilege('service_role', v_oid, 'EXECUTE') THEN
    PERFORM public.test_fail_r712_ko('helper assign grants', 'service_role missing EXECUTE');
    RAISE EXCEPTION 'FAIL helper assign service_role';
  END IF;
  PERFORM public.test_pass_r712_ko('helper assign grants', 'anon/authenticated denied; service_role allowed');
END
$$;

DO $$
DECLARE
  v_manager uuid := '56565656-5656-4656-8656-565656565656';
  v_tournament uuid;
  v_field_a uuid;
  v_field_b uuid;
  v_app_a uuid;
  v_app_b uuid;
  v_app_c uuid;
  v_ko uuid;
  v_foreign_ko uuid;
  v_token_hash text := repeat('c', 64);
  v_session_hash text := repeat('d', 64);
  v_issue jsonb;
  v_exchange jsonb;
  v_assign jsonb;
  v_row public.tournament_matches%ROWTYPE;
  v_before_field uuid;
  v_before_time timestamptz;
  v_before_duration integer;
BEGIN
  IF to_regprocedure('public.test_new_tournament(text)') IS NOT NULL THEN
    v_tournament := public.test_new_tournament('contract-r712-helper-ko');
  ELSE
    INSERT INTO public.tournaments (slug, name, age_group, date)
    VALUES ('contract-r712-helper-ko', 'contract-r712-helper-ko', 'U15', DATE '2026-12-27')
    RETURNING id INTO v_tournament;
  END IF;

  INSERT INTO auth.users (id, email)
  VALUES (v_manager, 'r712-ko-manager@disposable.test')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.profiles (id, email)
  VALUES (v_manager, 'r712-ko-manager@disposable.test')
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
    (v_tournament, 'accepted', 'koa@example.test', 'Club A', 'Team A', 'U15'),
    (v_tournament, 'accepted', 'kob@example.test', 'Club B', 'Team B', 'U15'),
    (v_tournament, 'accepted', 'koc@example.test', 'Club C', 'Team C', 'U15');
  SELECT id INTO v_app_a FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team A';
  SELECT id INTO v_app_b FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team B';
  SELECT id INTO v_app_c FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team C';

  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, round, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field_a, NULL, NULL,
    'knockout', 'quarterfinal', 'scheduled', 21,
    TIMESTAMPTZ '2026-12-27 14:00:00+00', 9, 1
  ) RETURNING id INTO v_ko;

  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, round, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field_b, NULL, NULL,
    'knockout', 'quarterfinal', 'scheduled', 22,
    TIMESTAMPTZ '2026-12-27 14:10:00+00', 9, 1
  ) RETURNING id INTO v_foreign_ko;

  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
  v_issue := public.issue_tournament_helper_token(
    v_tournament, v_field_a, 'Helfer KO', v_token_hash, now() + interval '2 hours'
  );
  IF COALESCE((v_issue->>'ok')::boolean, false) IS NOT TRUE THEN
    PERFORM public.test_fail_r712_ko('issue helper token', v_issue::text);
    RAISE EXCEPTION 'FAIL issue helper token';
  END IF;
  v_exchange := public.exchange_tournament_helper_token(v_token_hash, v_session_hash, 3600);
  IF COALESCE((v_exchange->>'ok')::boolean, false) IS NOT TRUE THEN
    PERFORM public.test_fail_r712_ko('exchange helper token', v_exchange::text);
    RAISE EXCEPTION 'FAIL exchange helper token';
  END IF;
  PERFORM public.test_pass_r712_ko('helper session', 'token issued and exchanged');

  SELECT field_id, scheduled_at, duration_minutes
    INTO v_before_field, v_before_time, v_before_duration
  FROM public.tournament_matches WHERE id = v_ko;

  v_assign := public.helper_assign_knockout_participants(
    v_session_hash, v_ko, 1, v_app_a, NULL, v_app_b, NULL
  );
  SELECT * INTO v_row FROM public.tournament_matches WHERE id = v_ko;
  IF COALESCE((v_assign->>'ok')::boolean, false) IS NOT TRUE
    OR v_row.home_application_id IS DISTINCT FROM v_app_a
    OR v_row.away_application_id IS DISTINCT FROM v_app_b
    OR v_row.field_id IS DISTINCT FROM v_before_field
    OR v_row.scheduled_at IS DISTINCT FROM v_before_time
    OR v_row.duration_minutes IS DISTINCT FROM v_before_duration
    OR v_row.row_version IS DISTINCT FROM 2
  THEN
    PERFORM public.test_fail_r712_ko('manual assign', COALESCE(v_assign::text, 'null'));
    RAISE EXCEPTION 'FAIL manual assign';
  END IF;
  PERFORM public.test_pass_r712_ko('manual assign', 'participants written; time/field/duration unchanged');

  v_assign := public.helper_assign_knockout_participants(
    v_session_hash, v_ko, 2, v_app_a, NULL, v_app_b, NULL
  );
  SELECT * INTO v_row FROM public.tournament_matches WHERE id = v_ko;
  IF COALESCE((v_assign->>'idempotent')::boolean, false) IS NOT TRUE
    OR v_row.row_version IS DISTINCT FROM 2
  THEN
    PERFORM public.test_fail_r712_ko('idempotent retry', COALESCE(v_assign::text, 'null'));
    RAISE EXCEPTION 'FAIL idempotent retry';
  END IF;
  PERFORM public.test_pass_r712_ko('idempotent retry', 'same assignment kept row_version');

  BEGIN
    PERFORM public.helper_assign_knockout_participants(
      v_session_hash, v_ko, 1, v_app_a, NULL, v_app_c, NULL
    );
    PERFORM public.test_fail_r712_ko('stale rollback', 'stale row_version succeeded');
    RAISE EXCEPTION 'FAIL stale rollback';
  EXCEPTION WHEN serialization_failure OR OTHERS THEN
    SELECT * INTO v_row FROM public.tournament_matches WHERE id = v_ko;
    IF SQLERRM ILIKE '%row version%' AND v_row.away_application_id IS NOT DISTINCT FROM v_app_b THEN
      PERFORM public.test_pass_r712_ko('stale rollback', 'stale write left previous assignment');
    ELSE
      PERFORM public.test_fail_r712_ko('stale rollback', SQLERRM);
      RAISE;
    END IF;
  END;

  BEGIN
    PERFORM public.helper_assign_knockout_participants(
      v_session_hash, v_foreign_ko, 1, v_app_a, NULL, v_app_b, NULL
    );
    PERFORM public.test_fail_r712_ko('field scope', 'ungranted field succeeded');
    RAISE EXCEPTION 'FAIL field scope';
  EXCEPTION WHEN insufficient_privilege OR OTHERS THEN
    IF SQLERRM ILIKE '%scope%' OR SQLSTATE = '42501' THEN
      PERFORM public.test_pass_r712_ko('field scope', SQLERRM);
    ELSE
      PERFORM public.test_fail_r712_ko('field scope', SQLERRM);
      RAISE;
    END IF;
  END;
END
$$;
