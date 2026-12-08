-- Release 7.1.1 — isolated extra-time contract (disposable PG17 only).
-- Loads the PREPARED (not applied) extra-time SQL, then asserts the explicit
-- start RPC, its guards, reset clearing and finish-after-extra-time.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_setting('app.disposable_competition_test', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Refusing extra-time tests without disposable marker.';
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

CREATE OR REPLACE FUNCTION public.test_pass_r711_et(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1-1-extra-time', p_name, true, p_detail);
END;
$$;

CREATE OR REPLACE FUNCTION public.test_fail_r711_et(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1-1-extra-time', p_name, false, p_detail);
END;
$$;

-- Runs p_sql and requires an error whose message contains p_expected.
CREATE OR REPLACE FUNCTION public.test_r711_et_expect_error(
  p_name text,
  p_sql text,
  p_expected text
)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    IF position(p_expected in SQLERRM) > 0 THEN
      PERFORM public.test_pass_r711_et(p_name, SQLERRM);
      RETURN;
    END IF;
    PERFORM public.test_fail_r711_et(p_name, SQLERRM);
    RAISE EXCEPTION 'FAIL %: unexpected error %', p_name, SQLERRM;
  END;
  PERFORM public.test_fail_r711_et(p_name, 'no error raised');
  RAISE EXCEPTION 'FAIL %: expected error containing %', p_name, p_expected;
END;
$$;

\i Release-7-1-1-Hotfix/PREPARED-20261208200000_helper_extra_time_period.sql

-- ---------------------------------------------------------------------------
-- 1) Schema + grants
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_missing text := '';
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tournaments' AND column_name = 'extra_time_minutes'
  ) THEN
    v_missing := v_missing || 'tournaments.extra_time_minutes ';
  END IF;
  IF (
    SELECT count(*) FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tournament_matches'
      AND column_name IN ('extra_time_started_at', 'extra_time_minutes', 'extra_time_pause_base_seconds')
  ) <> 3 THEN
    v_missing := v_missing || 'tournament_matches.extra_time_* ';
  END IF;
  IF v_missing <> '' THEN
    PERFORM public.test_fail_r711_et('extra-time columns exist', v_missing);
    RAISE EXCEPTION 'FAIL columns %', v_missing;
  END IF;
  PERFORM public.test_pass_r711_et('extra-time columns exist', 'ok');

  IF has_function_privilege('anon', 'public.helper_start_extra_time(text,uuid,integer)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.helper_start_extra_time(text,uuid,integer)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.helper_start_extra_time(text,uuid,integer)', 'EXECUTE')
  THEN
    PERFORM public.test_fail_r711_et('helper_start_extra_time EXECUTE service_role only', 'grant mismatch');
    RAISE EXCEPTION 'FAIL grants';
  END IF;
  PERFORM public.test_pass_r711_et('helper_start_extra_time EXECUTE service_role only', 'ok');

  IF EXISTS (
    SELECT 1 FROM information_schema.role_table_grants
    WHERE table_schema = 'public'
      AND table_name IN ('tournaments', 'tournament_matches')
      AND grantee IN ('anon', 'service_role')
      AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE')
  ) THEN
    PERFORM public.test_fail_r711_et('no anon/service_role table DML grants', 'unexpected grant');
    RAISE EXCEPTION 'FAIL table grants';
  END IF;
  PERFORM public.test_pass_r711_et('no anon/service_role table DML grants', 'ok');
END
$$;

SELECT public.test_r711_et_expect_error(
  'tournaments.extra_time_minutes > 30 rejected',
  $sql$INSERT INTO public.tournaments (slug, name, age_group, date, extra_time_minutes)
       VALUES ('contract-r711-et-bad', 'contract-r711-et-bad', 'U13', DATE '2026-12-09', 31)$sql$,
  'tournaments_extra_time_minutes_check'
);

-- ---------------------------------------------------------------------------
-- 2) Fixture: KO match on helper field, session, live 1:1
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_manager uuid := '11111111-1111-4111-8111-111111111172';
  v_role_id uuid;
  v_tournament uuid;
  v_field uuid;
  v_field_other uuid;
  v_app_a uuid;
  v_app_b uuid;
  v_match uuid;
  v_match_other uuid;
  v_issue jsonb;
  v_session_hash text := repeat('b0', 32);
BEGIN
  INSERT INTO auth.users (id) VALUES (v_manager) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.profiles (id, email)
  VALUES (v_manager, 'extra-time-mgr@disposable.test')
  ON CONFLICT (id) DO NOTHING;
  SELECT id INTO v_role_id FROM public.rbac_roles WHERE key = 'TOURNAMENT_MANAGER' LIMIT 1;
  IF v_role_id IS NOT NULL THEN
    INSERT INTO public.rbac_user_roles (user_id, role_id)
    VALUES (v_manager, v_role_id)
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.tournaments (slug, name, age_group, date)
  VALUES ('contract-r711-extra-time', 'contract-r711-extra-time', 'U13', DATE '2026-12-09')
  RETURNING id INTO v_tournament;

  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Feld ET', 1) RETURNING id INTO v_field;
  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Feld ET 2', 2) RETURNING id INTO v_field_other;

  INSERT INTO public.applications (tournament_id, status, contact_email, club_name, team_name, age_group)
  VALUES
    (v_tournament, 'accepted', 'et-a@example.test', 'Club ET A', 'Team ET A', 'U13'),
    (v_tournament, 'accepted', 'et-b@example.test', 'Club ET B', 'Team ET B', 'U13');
  SELECT id INTO v_app_a FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team ET A';
  SELECT id INTO v_app_b FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team ET B';

  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, round, status, sort_order, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field, v_app_a, v_app_b, 'knockout', 'final', 'scheduled', 1, 10, 1
  ) RETURNING id INTO v_match;

  -- Live KO draw on a foreign field (scope check).
  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, round, status, sort_order, duration_minutes, row_version,
    actual_started_at, live_home_score, live_away_score
  ) VALUES (
    v_tournament, v_field_other, v_app_a, v_app_b, 'knockout', 'third-place', 'live', 2, 10, 1,
    now() - interval '15 minutes', 0, 0
  ) RETURNING id INTO v_match_other;

  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
  v_issue := public.issue_tournament_helper_token(
    v_tournament, v_field, 'ET Helfer', repeat('c0', 32), clock_timestamp() + interval '4 hours'
  );
  IF COALESCE((v_issue->>'ok')::boolean, false) IS NOT TRUE THEN
    PERFORM public.test_fail_r711_et('fixture: issue token', coalesce(v_issue::text, 'null'));
    RAISE EXCEPTION 'FAIL issue';
  END IF;
  PERFORM public.exchange_tournament_helper_token(repeat('c0', 32), v_session_hash, 3600);

  PERFORM public.helper_start_match(v_session_hash, v_match, 1);          -- rv 2
  PERFORM public.helper_set_live_score(v_session_hash, v_match, 2, 1, 1); -- rv 3

  PERFORM set_config('app.r711_et_tournament', v_tournament::text, false);
  PERFORM set_config('app.r711_et_field', v_field::text, false);
  PERFORM set_config('app.r711_et_match', v_match::text, false);
  PERFORM set_config('app.r711_et_match_other', v_match_other::text, false);
  PERFORM set_config('app.r711_et_session', v_session_hash, false);
  PERFORM public.test_pass_r711_et('fixture: live KO draw on helper field', v_match::text);
END
$$;

-- ---------------------------------------------------------------------------
-- 3) Guards before a valid start
-- ---------------------------------------------------------------------------
SELECT public.test_r711_et_expect_error(
  'not configured (extra_time_minutes NULL) rejected',
  format(
    'SELECT public.helper_start_extra_time(%L, %L::uuid, 3)',
    current_setting('app.r711_et_session'), current_setting('app.r711_et_match')
  ),
  'Extra time not configured'
);

UPDATE public.tournaments
SET extra_time_minutes = 0
WHERE id = current_setting('app.r711_et_tournament')::uuid;

SELECT public.test_r711_et_expect_error(
  'extra_time_minutes = 0 means disabled',
  format(
    'SELECT public.helper_start_extra_time(%L, %L::uuid, 3)',
    current_setting('app.r711_et_session'), current_setting('app.r711_et_match')
  ),
  'Extra time not configured'
);

UPDATE public.tournaments
SET extra_time_minutes = 5
WHERE id = current_setting('app.r711_et_tournament')::uuid;

SELECT public.test_r711_et_expect_error(
  'regulation time still running rejected',
  format(
    'SELECT public.helper_start_extra_time(%L, %L::uuid, 3)',
    current_setting('app.r711_et_session'), current_setting('app.r711_et_match')
  ),
  'Regulation time not over'
);

-- Regulation (10 min) is over: started 11 minutes ago.
UPDATE public.tournament_matches
SET actual_started_at = now() - interval '11 minutes'
WHERE id = current_setting('app.r711_et_match')::uuid;

SELECT public.helper_set_live_score(
  current_setting('app.r711_et_session'), current_setting('app.r711_et_match')::uuid, 3, 2, 1
); -- rv 4

SELECT public.test_r711_et_expect_error(
  'non-draw rejected',
  format(
    'SELECT public.helper_start_extra_time(%L, %L::uuid, 4)',
    current_setting('app.r711_et_session'), current_setting('app.r711_et_match')
  ),
  'Extra time requires knockout draw'
);

SELECT public.helper_set_live_score(
  current_setting('app.r711_et_session'), current_setting('app.r711_et_match')::uuid, 4, 2, 2
); -- rv 5

SELECT public.test_r711_et_expect_error(
  'stale row_version rejected',
  format(
    'SELECT public.helper_start_extra_time(%L, %L::uuid, 4)',
    current_setting('app.r711_et_session'), current_setting('app.r711_et_match')
  ),
  'Row version conflict'
);

SELECT public.test_r711_et_expect_error(
  'foreign field rejected',
  format(
    'SELECT public.helper_start_extra_time(%L, %L::uuid, 1)',
    current_setting('app.r711_et_session'), current_setting('app.r711_et_match_other')
  ),
  'Field scope violation'
);

SELECT public.test_r711_et_expect_error(
  'invalid session rejected',
  format(
    'SELECT public.helper_start_extra_time(%L, %L::uuid, 5)',
    repeat('b9', 32), current_setting('app.r711_et_match')
  ),
  'Session invalid'
);

-- Group match on the helper field: never extra time.
DO $$
DECLARE
  v_group uuid;
  v_app_a uuid;
  v_app_b uuid;
BEGIN
  SELECT home_application_id, away_application_id INTO v_app_a, v_app_b
  FROM public.tournament_matches WHERE id = current_setting('app.r711_et_match')::uuid;

  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, status, sort_order, duration_minutes, row_version,
    actual_started_at, live_home_score, live_away_score
  ) VALUES (
    current_setting('app.r711_et_tournament')::uuid,
    current_setting('app.r711_et_field')::uuid,
    v_app_a, v_app_b, 'group', 'live', 3, 10, 1,
    now() - interval '12 minutes', 1, 1
  ) RETURNING id INTO v_group;

  PERFORM public.test_r711_et_expect_error(
    'group-phase draw rejected',
    format(
      'SELECT public.helper_start_extra_time(%L, %L::uuid, 1)',
      current_setting('app.r711_et_session'), v_group
    ),
    'Extra time requires knockout draw'
  );

  DELETE FROM public.tournament_matches WHERE id = v_group;
END
$$;

-- ---------------------------------------------------------------------------
-- 4) Valid start while paused at 00:00 (pause folded into base)
-- ---------------------------------------------------------------------------
SELECT public.helper_pause_resume_match(
  current_setting('app.r711_et_session'), current_setting('app.r711_et_match')::uuid, 5, true
); -- rv 6

UPDATE public.tournament_matches
SET paused_at = now() - interval '30 seconds'
WHERE id = current_setting('app.r711_et_match')::uuid;

DO $$
DECLARE
  v_result jsonb;
  v_row public.tournament_matches%ROWTYPE;
  v_audit integer;
BEGIN
  v_result := public.helper_start_extra_time(
    current_setting('app.r711_et_session'), current_setting('app.r711_et_match')::uuid, 6
  );
  SELECT * INTO v_row FROM public.tournament_matches WHERE id = current_setting('app.r711_et_match')::uuid;

  IF COALESCE((v_result->>'ok')::boolean, false) IS NOT TRUE
    OR (v_result->>'row_version')::integer IS DISTINCT FROM 7
    OR v_row.row_version IS DISTINCT FROM 7
    OR v_row.status IS DISTINCT FROM 'live'
    OR v_row.extra_time_started_at IS DISTINCT FROM now()
    OR v_row.extra_time_minutes IS DISTINCT FROM 5
    OR v_row.extra_time_pause_base_seconds IS DISTINCT FROM 30
    OR v_row.pause_total_seconds IS DISTINCT FROM 30
    OR v_row.paused_at IS NOT NULL
    OR v_row.home_score IS NOT NULL
    OR v_row.live_home_score IS DISTINCT FROM 2
  THEN
    PERFORM public.test_fail_r711_et(
      'start extra time snapshots config and folds pause',
      format('result=%s row=%s', v_result, row_to_json(v_row))
    );
    RAISE EXCEPTION 'FAIL start';
  END IF;
  PERFORM public.test_pass_r711_et('start extra time snapshots config and folds pause', v_result::text);

  SELECT count(*) INTO v_audit
  FROM public.tournament_control_audit
  WHERE entity_id = v_row.id AND action = 'helper.extra_time.start' AND actor_type = 'helper';
  IF v_audit <> 1 THEN
    PERFORM public.test_fail_r711_et('extra-time start audited', 'audit rows=' || v_audit);
    RAISE EXCEPTION 'FAIL audit';
  END IF;
  PERFORM public.test_pass_r711_et('extra-time start audited', 'ok');
END
$$;

SELECT public.test_r711_et_expect_error(
  'second start rejected',
  format(
    'SELECT public.helper_start_extra_time(%L, %L::uuid, 7)',
    current_setting('app.r711_et_session'), current_setting('app.r711_et_match')
  ),
  'Extra time already started'
);

SELECT public.test_r711_et_expect_error(
  'shape check: partial extra-time state rejected',
  format(
    'UPDATE public.tournament_matches SET extra_time_minutes = NULL WHERE id = %L::uuid',
    current_setting('app.r711_et_match')
  ),
  'tournament_matches_extra_time_shape_check'
);

-- ---------------------------------------------------------------------------
-- 5) Reset clears extra-time state (helper reset + generic reset path)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_row public.tournament_matches%ROWTYPE;
BEGIN
  PERFORM public.helper_reset_live_match_to_unplayed(
    current_setting('app.r711_et_session'), current_setting('app.r711_et_match')::uuid, 7
  ); -- rv 8
  SELECT * INTO v_row FROM public.tournament_matches WHERE id = current_setting('app.r711_et_match')::uuid;
  IF v_row.status IS DISTINCT FROM 'scheduled'
    OR v_row.extra_time_started_at IS NOT NULL
    OR v_row.extra_time_minutes IS NOT NULL
    OR v_row.extra_time_pause_base_seconds IS NOT NULL
    OR v_row.pause_total_seconds <> 0
  THEN
    PERFORM public.test_fail_r711_et('helper reset clears extra time', row_to_json(v_row)::text);
    RAISE EXCEPTION 'FAIL helper reset';
  END IF;
  PERFORM public.test_pass_r711_et('helper reset clears extra time', 'ok');

  -- Admin match / tournament resets share the same contract
  -- (actual_started_at → NULL); assert the trigger on the raw column write.
  UPDATE public.tournament_matches
  SET extra_time_started_at = now(), extra_time_minutes = 5, extra_time_pause_base_seconds = 0,
      actual_started_at = now() - interval '20 minutes', status = 'live'
  WHERE id = current_setting('app.r711_et_match_other')::uuid;
  UPDATE public.tournament_matches
  SET actual_started_at = NULL, status = 'scheduled', live_home_score = NULL, live_away_score = NULL
  WHERE id = current_setting('app.r711_et_match_other')::uuid;
  SELECT * INTO v_row FROM public.tournament_matches WHERE id = current_setting('app.r711_et_match_other')::uuid;
  IF v_row.extra_time_started_at IS NOT NULL OR v_row.extra_time_minutes IS NOT NULL THEN
    PERFORM public.test_fail_r711_et('any reset to not-started clears extra time', row_to_json(v_row)::text);
    RAISE EXCEPTION 'FAIL trigger';
  END IF;
  PERFORM public.test_pass_r711_et('any reset to not-started clears extra time', 'ok');
END
$$;

-- ---------------------------------------------------------------------------
-- 6) Restart → extra time → expired → finish with penalties keeps marker
-- ---------------------------------------------------------------------------
SELECT public.helper_start_match(
  current_setting('app.r711_et_session'), current_setting('app.r711_et_match')::uuid, 8
); -- rv 9
SELECT public.helper_set_live_score(
  current_setting('app.r711_et_session'), current_setting('app.r711_et_match')::uuid, 9, 1, 1
); -- rv 10
UPDATE public.tournament_matches
SET actual_started_at = now() - interval '25 minutes'
WHERE id = current_setting('app.r711_et_match')::uuid;
SELECT public.helper_start_extra_time(
  current_setting('app.r711_et_session'), current_setting('app.r711_et_match')::uuid, 10
); -- rv 11

DO $$
DECLARE
  v_row public.tournament_matches%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.tournament_matches WHERE id = current_setting('app.r711_et_match')::uuid;
  IF v_row.extra_time_started_at IS NULL OR v_row.row_version <> 11 THEN
    PERFORM public.test_fail_r711_et('restart after reset allows a fresh extra time', row_to_json(v_row)::text);
    RAISE EXCEPTION 'FAIL restart';
  END IF;
  PERFORM public.test_pass_r711_et('restart after reset allows a fresh extra time', 'ok');

  PERFORM public.helper_finish_match(
    current_setting('app.r711_et_session'), v_row.id, 11, NULL, NULL, 'penalties', 4, 3
  );
  SELECT * INTO v_row FROM public.tournament_matches WHERE id = v_row.id;
  IF v_row.status IS DISTINCT FROM 'completed'
    OR v_row.decided_by IS DISTINCT FROM 'penalties'
    OR v_row.home_score IS DISTINCT FROM 1
    OR v_row.away_score IS DISTINCT FROM 1
    OR v_row.home_penalties IS DISTINCT FROM 4
    OR v_row.extra_time_started_at IS NULL
    OR v_row.extra_time_minutes IS DISTINCT FROM 5
  THEN
    PERFORM public.test_fail_r711_et('finish after extra time keeps marker + penalties', row_to_json(v_row)::text);
    RAISE EXCEPTION 'FAIL finish';
  END IF;
  PERFORM public.test_pass_r711_et('finish after extra time keeps marker + penalties', 'ok');
END
$$;

SELECT public.test_r711_et_expect_error(
  'completed match rejected',
  format(
    'SELECT public.helper_start_extra_time(%L, %L::uuid, 12)',
    current_setting('app.r711_et_session'), current_setting('app.r711_et_match')
  ),
  'Match is not live'
);

-- ---------------------------------------------------------------------------
-- 7) Bambini never gets extra time (explicit format + legacy inference)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_manager uuid := '11111111-1111-4111-8111-111111111172';
  v_tournament uuid;
  v_field uuid;
  v_app_a uuid;
  v_app_b uuid;
  v_match uuid;
  v_session_hash text := repeat('b1', 32);
BEGIN
  INSERT INTO public.tournaments (slug, name, age_group, date, competition_format, extra_time_minutes)
  VALUES ('contract-r711-et-bambini', 'contract-r711-et-bambini', 'U7', DATE '2026-12-09', 'bambini', 5)
  RETURNING id INTO v_tournament;
  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Feld Bambini', 1) RETURNING id INTO v_field;
  INSERT INTO public.applications (tournament_id, status, contact_email, club_name, team_name, age_group)
  VALUES
    (v_tournament, 'accepted', 'etb-a@example.test', 'Club B A', 'Team B A', 'U7'),
    (v_tournament, 'accepted', 'etb-b@example.test', 'Club B B', 'Team B B', 'U7');
  SELECT id INTO v_app_a FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team B A';
  SELECT id INTO v_app_b FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team B B';
  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, round, status, sort_order, duration_minutes, row_version,
    actual_started_at, live_home_score, live_away_score
  ) VALUES (
    v_tournament, v_field, v_app_a, v_app_b, 'knockout', 'final', 'live', 1, 8, 1,
    now() - interval '10 minutes', 0, 0
  ) RETURNING id INTO v_match;

  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
  PERFORM public.issue_tournament_helper_token(
    v_tournament, v_field, 'Bambini Helfer', repeat('c1', 32), clock_timestamp() + interval '4 hours'
  );
  PERFORM public.exchange_tournament_helper_token(repeat('c1', 32), v_session_hash, 3600);

  PERFORM public.test_r711_et_expect_error(
    'Bambini (competition_format) never gets extra time',
    format('SELECT public.helper_start_extra_time(%L, %L::uuid, 1)', v_session_hash, v_match),
    'Extra time not configured'
  );

  UPDATE public.tournaments
  SET competition_format = NULL, age_group = 'Bambini'
  WHERE id = v_tournament;
  PERFORM public.test_r711_et_expect_error(
    'Bambini (legacy age group) never gets extra time',
    format('SELECT public.helper_start_extra_time(%L, %L::uuid, 1)', v_session_hash, v_match),
    'Extra time not configured'
  );

  UPDATE public.tournaments
  SET age_group = 'U9', play_format = 'Kinderfestival ohne Wertung'
  WHERE id = v_tournament;
  PERFORM public.test_r711_et_expect_error(
    'Bambini (legacy play format) never gets extra time',
    format('SELECT public.helper_start_extra_time(%L, %L::uuid, 1)', v_session_hash, v_match),
    'Extra time not configured'
  );
END
$$;
