-- Release 7.1G — REAL PostgreSQL runtime for result reset (disposable cluster only).
-- Compares actual BEFORE vs AFTER values: scores, status, play times, pairings,
-- scheduled times, fields, seeds, KO slots. Not just RPC existence.
-- Also covers: permissions, completed lock, dependent KO clear, full reset.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_setting('app.disposable_competition_test', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Refusing Release 7.1 result-reset PG tests without disposable marker.';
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

CREATE OR REPLACE FUNCTION public.test_pass_r71_reset(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1-result-reset', p_name, true, p_detail);
END;
$$;

CREATE OR REPLACE FUNCTION public.test_fail_r71_reset(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1-result-reset', p_name, false, p_detail);
END;
$$;

DO $$
DECLARE
  v_manager uuid := '11111111-1111-4111-8111-111111111111';
  v_neither uuid := '44444444-4444-4444-8444-444444444444';
  v_tournament uuid;
  v_field uuid;
  v_group uuid;
  v_app_a uuid;
  v_app_b uuid;
  v_app_c uuid;
  v_app_d uuid;
  v_group_match uuid;
  v_group_match_b uuid;
  v_ko_semi uuid;
  v_ko_final uuid;
  v_sched_a timestamptz;
  v_sched_b timestamptz;
  v_sched_semi timestamptz;
  v_sched_final timestamptz;
  v_before record;
  v_after record;
  v_rpc jsonb;
  v_row_version integer;
  v_pts_a integer;
  v_pts_b integer;
  v_audit_count integer;
  v_reset_count integer;
  v_cleared_ko integer;
  v_preserved integer;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES (v_manager, 'manager@disposable.test'), (v_neither, 'neither@disposable.test')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.rbac_user_roles (user_id, role_id)
  SELECT v_manager, id FROM public.rbac_roles WHERE key = 'TOURNAMENT_MANAGER'
  ON CONFLICT DO NOTHING;

  -- contract- prefix keeps snapshot drift filter clean.
  INSERT INTO public.tournaments (slug, name, age_group, date, status)
  VALUES (
    'contract-r71-result-reset',
    'contract-r71-result-reset',
    'U13',
    DATE '2026-12-06',
    'active'
  )
  RETURNING id INTO v_tournament;

  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Feld Reset', 1)
  RETURNING id INTO v_field;

  INSERT INTO public.tournament_groups (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Gruppe R', 1)
  RETURNING id INTO v_group;

  INSERT INTO public.applications (tournament_id, status, contact_email, club_name, team_name, age_group)
  VALUES
    (v_tournament, 'accepted', 'rr-a@example.test', 'Club A', 'RR-A', 'U13'),
    (v_tournament, 'accepted', 'rr-b@example.test', 'Club B', 'RR-B', 'U13'),
    (v_tournament, 'accepted', 'rr-c@example.test', 'Club C', 'RR-C', 'U13'),
    (v_tournament, 'accepted', 'rr-d@example.test', 'Club D', 'RR-D', 'U13');
  SELECT id INTO v_app_a FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'RR-A';
  SELECT id INTO v_app_b FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'RR-B';
  SELECT id INTO v_app_c FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'RR-C';
  SELECT id INTO v_app_d FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'RR-D';

  INSERT INTO public.tournament_group_members (group_id, application_id)
  VALUES
    (v_group, v_app_a),
    (v_group, v_app_b),
    (v_group, v_app_c),
    (v_group, v_app_d);

  v_sched_a := timezone('UTC', timestamp '2026-12-06 09:00');
  v_sched_b := timezone('UTC', timestamp '2026-12-06 09:20');
  v_sched_semi := timezone('UTC', timestamp '2026-12-06 11:00');
  v_sched_final := timezone('UTC', timestamp '2026-12-06 12:00');

  -- Two completed group matches (standings material).
  INSERT INTO public.tournament_matches (
    tournament_id, group_id, field_id,
    home_application_id, away_application_id,
    phase, status, sort_order, scheduled_at, duration_minutes,
    home_score, away_score, actual_started_at, actual_ended_at, row_version
  ) VALUES (
    v_tournament, v_group, v_field,
    v_app_a, v_app_b,
    'group', 'completed', 1, v_sched_a, 12,
    3, 1,
    v_sched_a + interval '1 minute',
    v_sched_a + interval '13 minutes',
    4
  ) RETURNING id INTO v_group_match;

  INSERT INTO public.tournament_matches (
    tournament_id, group_id, field_id,
    home_application_id, away_application_id,
    phase, status, sort_order, scheduled_at, duration_minutes,
    home_score, away_score, actual_started_at, actual_ended_at, row_version
  ) VALUES (
    v_tournament, v_group, v_field,
    v_app_c, v_app_d,
    'group', 'completed', 2, v_sched_b, 12,
    2, 2,
    v_sched_b + interval '1 minute',
    v_sched_b + interval '13 minutes',
    3
  ) RETURNING id INTO v_group_match_b;

  -- KO final placeholder first (target of feeder link).
  INSERT INTO public.tournament_matches (
    tournament_id, field_id,
    home_application_id, away_application_id,
    home_seed, away_seed,
    phase, round, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field,
    NULL, NULL,
    1, 2,
    'knockout', 'final', 'scheduled', 20, v_sched_final, 15, 1
  ) RETURNING id INTO v_ko_final;

  -- KO semi with result + assigned participants; feeds final home slot.
  INSERT INTO public.tournament_matches (
    tournament_id, field_id,
    home_application_id, away_application_id,
    home_seed, away_seed,
    phase, round, status, sort_order, scheduled_at, duration_minutes,
    home_score, away_score,
    actual_started_at, actual_ended_at,
    next_match_id, next_match_slot,
    row_version
  ) VALUES (
    v_tournament, v_field,
    v_app_a, v_app_c,
    1, 3,
    'knockout', 'semifinal', 'completed', 10, v_sched_semi, 15,
    4, 0,
    v_sched_semi + interval '1 minute',
    v_sched_semi + interval '16 minutes',
    v_ko_final, 'home',
    5
  ) RETURNING id INTO v_ko_semi;

  -- Final already has winner assigned from semi (simulates advance).
  UPDATE public.tournament_matches
  SET home_application_id = v_app_a, away_application_id = v_app_b, row_version = 2
  WHERE id = v_ko_final;

  -- -----------------------------------------------------------------------
  -- 0) RPC existence (sanity; real behavior covered below)
  -- -----------------------------------------------------------------------
  IF to_regprocedure('public.reset_match_result_to_unplayed(uuid,integer,boolean)') IS NULL
    OR to_regprocedure('public.reset_tournament_results_to_unplayed(uuid,boolean)') IS NULL
  THEN
    PERFORM public.test_fail_r71_reset('rpc present', 'missing reset RPCs');
    RAISE EXCEPTION 'FAIL missing reset RPCs';
  END IF;
  PERFORM public.test_pass_r71_reset('rpc present', 'single + full reset RPCs');

  -- -----------------------------------------------------------------------
  -- 1) Permission deny: neither user / no jwt
  -- -----------------------------------------------------------------------
  PERFORM set_config('request.jwt.claim.sub', v_neither::text, true);
  BEGIN
    PERFORM public.reset_match_result_to_unplayed(v_group_match, 4, false);
    PERFORM public.test_fail_r71_reset('permission deny neither', 'unauthorized reset succeeded');
    RAISE EXCEPTION 'FAIL permission neither';
  EXCEPTION WHEN insufficient_privilege OR OTHERS THEN
    IF SQLERRM ILIKE '%not authorized%' OR SQLSTATE = '42501' THEN
      PERFORM public.test_pass_r71_reset('permission deny neither', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71_reset('permission deny neither', SQLERRM);
      RAISE;
    END IF;
  END;

  PERFORM set_config('request.jwt.claim.sub', '', true);
  BEGIN
    PERFORM public.reset_match_result_to_unplayed(v_group_match, 4, false);
    PERFORM public.test_fail_r71_reset('permission deny anon jwt', 'null auth reset succeeded');
    RAISE EXCEPTION 'FAIL permission anon';
  EXCEPTION WHEN insufficient_privilege OR OTHERS THEN
    IF SQLERRM ILIKE '%not authorized%' OR SQLSTATE = '42501' THEN
      PERFORM public.test_pass_r71_reset('permission deny anon jwt', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71_reset('permission deny anon jwt', SQLERRM);
      RAISE;
    END IF;
  END;

  -- -----------------------------------------------------------------------
  -- 2) Standings BEFORE single reset (points from completed group match)
  -- -----------------------------------------------------------------------
  SELECT
    COALESCE(SUM(CASE
      WHEN home_application_id = v_app_a AND home_score > away_score THEN 3
      WHEN away_application_id = v_app_a AND away_score > home_score THEN 3
      WHEN (home_application_id = v_app_a OR away_application_id = v_app_a)
        AND home_score IS NOT NULL AND away_score IS NOT NULL AND home_score = away_score THEN 1
      ELSE 0
    END), 0)::integer,
    COALESCE(SUM(CASE
      WHEN home_application_id = v_app_b AND home_score > away_score THEN 3
      WHEN away_application_id = v_app_b AND away_score > home_score THEN 3
      WHEN (home_application_id = v_app_b OR away_application_id = v_app_b)
        AND home_score IS NOT NULL AND away_score IS NOT NULL AND home_score = away_score THEN 1
      ELSE 0
    END), 0)::integer
  INTO v_pts_a, v_pts_b
  FROM public.tournament_matches
  WHERE tournament_id = v_tournament AND phase = 'group' AND status = 'completed';

  IF v_pts_a IS DISTINCT FROM 3 OR v_pts_b IS DISTINCT FROM 0 THEN
    PERFORM public.test_fail_r71_reset(
      'standings before single reset',
      format('expected A=3 B=0 got A=%s B=%s', v_pts_a, v_pts_b)
    );
    RAISE EXCEPTION 'FAIL standings before';
  END IF;
  PERFORM public.test_pass_r71_reset('standings before single reset', format('A=%s B=%s', v_pts_a, v_pts_b));

  -- -----------------------------------------------------------------------
  -- 3) Single-match reset: BEFORE snapshot → AFTER compare
  -- -----------------------------------------------------------------------
  SELECT
    id, status, home_score, away_score, live_home_score, live_away_score,
    home_application_id, away_application_id, field_id, scheduled_at,
    actual_started_at, actual_ended_at, row_version, duration_minutes, phase
  INTO v_before
  FROM public.tournament_matches WHERE id = v_group_match;

  IF v_before.status IS DISTINCT FROM 'completed'
    OR v_before.home_score IS DISTINCT FROM 3
    OR v_before.away_score IS DISTINCT FROM 1
    OR v_before.actual_started_at IS NULL
    OR v_before.actual_ended_at IS NULL
  THEN
    PERFORM public.test_fail_r71_reset('single reset before state', row_to_json(v_before)::text);
    RAISE EXCEPTION 'FAIL before state';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
  v_rpc := public.reset_match_result_to_unplayed(v_group_match, v_before.row_version, false);
  IF COALESCE((v_rpc->>'ok')::boolean, false) IS NOT TRUE THEN
    PERFORM public.test_fail_r71_reset('single match reset rpc', v_rpc::text);
    RAISE EXCEPTION 'FAIL single reset rpc';
  END IF;

  SELECT
    id, status, home_score, away_score, live_home_score, live_away_score,
    home_application_id, away_application_id, field_id, scheduled_at,
    actual_started_at, actual_ended_at, row_version, duration_minutes, phase,
    home_penalties, away_penalties, decided_by, pause_total_seconds, paused_at
  INTO v_after
  FROM public.tournament_matches WHERE id = v_group_match;

  IF v_after.status IS DISTINCT FROM 'scheduled'
    OR v_after.home_score IS NOT NULL
    OR v_after.away_score IS NOT NULL
    OR v_after.live_home_score IS NOT NULL
    OR v_after.live_away_score IS NOT NULL
    OR v_after.actual_started_at IS NOT NULL
    OR v_after.actual_ended_at IS NOT NULL
    OR v_after.paused_at IS NOT NULL
    OR COALESCE(v_after.pause_total_seconds, -1) IS DISTINCT FROM 0
    OR v_after.home_penalties IS NOT NULL
    OR v_after.away_penalties IS NOT NULL
    OR v_after.decided_by IS DISTINCT FROM 'regular'
  THEN
    PERFORM public.test_fail_r71_reset('single reset clears play state', row_to_json(v_after)::text);
    RAISE EXCEPTION 'FAIL clear play state';
  END IF;
  PERFORM public.test_pass_r71_reset(
    'single reset clears results/status/play times',
    'status=scheduled scores/null actual_*=null'
  );

  IF v_after.home_application_id IS DISTINCT FROM v_before.home_application_id
    OR v_after.away_application_id IS DISTINCT FROM v_before.away_application_id
    OR v_after.field_id IS DISTINCT FROM v_before.field_id
    OR v_after.scheduled_at IS DISTINCT FROM v_before.scheduled_at
    OR v_after.duration_minutes IS DISTINCT FROM v_before.duration_minutes
    OR v_after.phase IS DISTINCT FROM v_before.phase
  THEN
    PERFORM public.test_fail_r71_reset(
      'single reset preserves pairing/schedule',
      format('before=%s after=%s', row_to_json(v_before), row_to_json(v_after))
    );
    RAISE EXCEPTION 'FAIL preserve pairing';
  END IF;
  PERFORM public.test_pass_r71_reset(
    'single reset preserves pairing + scheduled time + field',
    format('home=%s away=%s sched=%s field=%s',
      v_after.home_application_id, v_after.away_application_id,
      v_after.scheduled_at, v_after.field_id)
  );

  IF v_after.row_version IS DISTINCT FROM v_before.row_version + 1 THEN
    PERFORM public.test_fail_r71_reset(
      'single reset bumps row_version',
      format('%s -> %s', v_before.row_version, v_after.row_version)
    );
    RAISE EXCEPTION 'FAIL row_version';
  END IF;
  PERFORM public.test_pass_r71_reset('single reset bumps row_version', v_after.row_version::text);

  -- Standings AFTER: A no longer has points from that match.
  SELECT
    COALESCE(SUM(CASE
      WHEN home_application_id = v_app_a AND home_score > away_score THEN 3
      WHEN away_application_id = v_app_a AND away_score > home_score THEN 3
      WHEN (home_application_id = v_app_a OR away_application_id = v_app_a)
        AND home_score IS NOT NULL AND away_score IS NOT NULL AND home_score = away_score THEN 1
      ELSE 0
    END), 0)::integer
  INTO v_pts_a
  FROM public.tournament_matches
  WHERE tournament_id = v_tournament AND phase = 'group' AND status = 'completed'
    AND home_score IS NOT NULL AND away_score IS NOT NULL;

  IF v_pts_a IS DISTINCT FROM 0 THEN
    PERFORM public.test_fail_r71_reset('standings after single reset', format('A still has %s pts', v_pts_a));
    RAISE EXCEPTION 'FAIL standings after';
  END IF;
  PERFORM public.test_pass_r71_reset('standings after single reset', 'A=0 (match unplayed)');

  SELECT count(*)::integer INTO v_audit_count
  FROM public.tournament_control_audit
  WHERE tournament_id = v_tournament
    AND action = 'result.reset.match'
    AND entity_id = v_group_match;
  IF v_audit_count < 1 THEN
    PERFORM public.test_fail_r71_reset('single reset audit', 'missing audit row');
    RAISE EXCEPTION 'FAIL audit';
  END IF;
  PERFORM public.test_pass_r71_reset('single reset writes audit', format('count=%s', v_audit_count));

  -- Stale row_version rejected
  BEGIN
    PERFORM public.reset_match_result_to_unplayed(v_group_match, v_before.row_version, false);
    PERFORM public.test_fail_r71_reset('stale row_version rejected', 'stale succeeded');
    RAISE EXCEPTION 'FAIL stale';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE '%stale%' OR SQLSTATE = '40001' THEN
      PERFORM public.test_pass_r71_reset('stale row_version rejected', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71_reset('stale row_version rejected', SQLERRM);
      RAISE;
    END IF;
  END;

  -- -----------------------------------------------------------------------
  -- 4) Dependent KO: single reset clears KO participants when requested
  -- -----------------------------------------------------------------------
  SELECT
    id, status, home_score, away_score, home_application_id, away_application_id,
    home_seed, away_seed, field_id, scheduled_at, next_match_id, next_match_slot,
    actual_started_at, row_version
  INTO v_before
  FROM public.tournament_matches WHERE id = v_ko_semi;

  v_rpc := public.reset_match_result_to_unplayed(v_ko_semi, v_before.row_version, true);
  IF COALESCE((v_rpc->>'ok')::boolean, false) IS NOT TRUE THEN
    PERFORM public.test_fail_r71_reset('ko feeder reset rpc', v_rpc::text);
    RAISE EXCEPTION 'FAIL ko feeder reset';
  END IF;

  SELECT
    status, home_score, away_score, home_application_id, away_application_id,
    home_seed, away_seed, field_id, scheduled_at, next_match_id, next_match_slot,
    actual_started_at, actual_ended_at
  INTO v_after
  FROM public.tournament_matches WHERE id = v_ko_semi;

  IF v_after.status IS DISTINCT FROM 'scheduled'
    OR v_after.home_score IS NOT NULL
    OR v_after.away_score IS NOT NULL
    OR v_after.actual_started_at IS NOT NULL
    OR v_after.home_application_id IS NOT NULL
    OR v_after.away_application_id IS NOT NULL
  THEN
    PERFORM public.test_fail_r71_reset('ko feeder reset clears result+participants', row_to_json(v_after)::text);
    RAISE EXCEPTION 'FAIL ko clear';
  END IF;

  IF v_after.home_seed IS DISTINCT FROM v_before.home_seed
    OR v_after.away_seed IS DISTINCT FROM v_before.away_seed
    OR v_after.field_id IS DISTINCT FROM v_before.field_id
    OR v_after.scheduled_at IS DISTINCT FROM v_before.scheduled_at
    OR v_after.next_match_id IS DISTINCT FROM v_before.next_match_id
    OR v_after.next_match_slot IS DISTINCT FROM v_before.next_match_slot
  THEN
    PERFORM public.test_fail_r71_reset(
      'ko feeder preserves seeds/links/schedule',
      format('before=%s after=%s', row_to_json(v_before), row_to_json(v_after))
    );
    RAISE EXCEPTION 'FAIL ko preserve';
  END IF;
  PERFORM public.test_pass_r71_reset(
    'dependent KO single reset clears participants, keeps seeds/links/times',
    format('next=%s slot=%s seeds=%s/%s', v_after.next_match_id, v_after.next_match_slot, v_after.home_seed, v_after.away_seed)
  );

  -- -----------------------------------------------------------------------
  -- 5) Full tournament reset: BEFORE → AFTER for remaining played matches
  -- -----------------------------------------------------------------------
  -- Re-play group match B still completed; restore semi as completed for full reset coverage.
  UPDATE public.tournament_matches
  SET
    home_application_id = v_app_a,
    away_application_id = v_app_c,
    home_score = 1,
    away_score = 0,
    status = 'completed',
    actual_started_at = v_sched_semi + interval '2 minutes',
    actual_ended_at = v_sched_semi + interval '17 minutes',
    row_version = row_version + 1
  WHERE id = v_ko_semi;

  UPDATE public.tournament_matches
  SET
    home_application_id = v_app_a,
    away_application_id = v_app_b,
    home_score = 2,
    away_score = 1,
    status = 'completed',
    actual_started_at = v_sched_final + interval '1 minute',
    actual_ended_at = v_sched_final + interval '16 minutes',
    row_version = row_version + 1
  WHERE id = v_ko_final;

  SELECT count(*)::integer INTO v_preserved
  FROM public.tournament_matches
  WHERE tournament_id = v_tournament;

  -- Capture pairing fingerprint before full reset.
  CREATE TEMP TABLE tmp_r71_reset_fingerprint ON COMMIT DROP AS
  SELECT
    id,
    home_application_id AS home_app,
    away_application_id AS away_app,
    field_id,
    scheduled_at,
    duration_minutes,
    home_seed,
    away_seed,
    next_match_id,
    next_match_slot,
    phase,
    round,
    sort_order
  FROM public.tournament_matches
  WHERE tournament_id = v_tournament;

  v_rpc := public.reset_tournament_results_to_unplayed(v_tournament, true);
  IF COALESCE((v_rpc->>'ok')::boolean, false) IS NOT TRUE THEN
    PERFORM public.test_fail_r71_reset('full tournament reset rpc', v_rpc::text);
    RAISE EXCEPTION 'FAIL full reset rpc';
  END IF;
  v_reset_count := COALESCE((v_rpc->>'reset_count')::integer, -1);
  v_cleared_ko := COALESCE((v_rpc->>'cleared_knockout_slots')::integer, -1);
  IF v_reset_count < 2 OR v_cleared_ko < 1 THEN
    PERFORM public.test_fail_r71_reset(
      'full reset counts',
      format('reset_count=%s cleared_ko=%s payload=%s', v_reset_count, v_cleared_ko, v_rpc)
    );
    RAISE EXCEPTION 'FAIL full reset counts';
  END IF;
  PERFORM public.test_pass_r71_reset(
    'full reset rpc returns counts',
    format('reset_count=%s cleared_ko=%s', v_reset_count, v_cleared_ko)
  );

  -- All matches unplayed (no scores / no actual times / scheduled).
  IF EXISTS (
    SELECT 1 FROM public.tournament_matches
    WHERE tournament_id = v_tournament
      AND (
        status IS DISTINCT FROM 'scheduled'
        OR home_score IS NOT NULL
        OR away_score IS NOT NULL
        OR live_home_score IS NOT NULL
        OR live_away_score IS NOT NULL
        OR actual_started_at IS NOT NULL
        OR actual_ended_at IS NOT NULL
      )
  ) THEN
    PERFORM public.test_fail_r71_reset('full reset all unplayed', 'played state remains');
    RAISE EXCEPTION 'FAIL full unplayed';
  END IF;
  PERFORM public.test_pass_r71_reset('full reset clears all results/status/play times', 'all scheduled + null scores');

  -- KO participants cleared; group pairings preserved.
  IF EXISTS (
    SELECT 1 FROM public.tournament_matches
    WHERE tournament_id = v_tournament
      AND phase = 'knockout'
      AND (
        home_application_id IS NOT NULL
        OR away_application_id IS NOT NULL
        OR home_external_team_id IS NOT NULL
        OR away_external_team_id IS NOT NULL
      )
  ) THEN
    PERFORM public.test_fail_r71_reset('full reset clears KO slots', 'KO participants remain');
    RAISE EXCEPTION 'FAIL ko slots';
  END IF;
  PERFORM public.test_pass_r71_reset('full reset clears KO participant slots', 'knockout teams null');

  IF EXISTS (
    SELECT 1
    FROM public.tournament_matches m
    JOIN tmp_r71_reset_fingerprint f ON f.id = m.id
    WHERE m.tournament_id = v_tournament
      AND m.phase = 'group'
      AND (
        m.home_application_id IS DISTINCT FROM f.home_app
        OR m.away_application_id IS DISTINCT FROM f.away_app
      )
  ) THEN
    PERFORM public.test_fail_r71_reset('full reset preserves group pairings', 'group pairing changed');
    RAISE EXCEPTION 'FAIL group pairing';
  END IF;
  PERFORM public.test_pass_r71_reset('full reset preserves group pairings', 'group home/away unchanged');

  IF EXISTS (
    SELECT 1
    FROM public.tournament_matches m
    JOIN tmp_r71_reset_fingerprint f ON f.id = m.id
    WHERE m.tournament_id = v_tournament
      AND (
        m.field_id IS DISTINCT FROM f.field_id
        OR m.scheduled_at IS DISTINCT FROM f.scheduled_at
        OR m.duration_minutes IS DISTINCT FROM f.duration_minutes
        OR m.home_seed IS DISTINCT FROM f.home_seed
        OR m.away_seed IS DISTINCT FROM f.away_seed
        OR m.next_match_id IS DISTINCT FROM f.next_match_id
        OR m.next_match_slot IS DISTINCT FROM f.next_match_slot
        OR m.phase IS DISTINCT FROM f.phase
        OR m.round IS DISTINCT FROM f.round
        OR m.sort_order IS DISTINCT FROM f.sort_order
      )
  ) THEN
    PERFORM public.test_fail_r71_reset(
      'full reset preserves schedule/seeds/structure',
      'fingerprint mismatch'
    );
    RAISE EXCEPTION 'FAIL structure preserve';
  END IF;
  PERFORM public.test_pass_r71_reset(
    'full reset preserves schedule times, fields, seeds, KO links, match IDs',
    format('matches=%s', v_preserved)
  );

  SELECT count(*)::integer INTO v_preserved
  FROM public.tournament_matches WHERE tournament_id = v_tournament;
  IF v_preserved IS DISTINCT FROM (SELECT count(*)::integer FROM tmp_r71_reset_fingerprint) THEN
    PERFORM public.test_fail_r71_reset('full reset does not delete matches', 'row count changed');
    RAISE EXCEPTION 'FAIL match count';
  END IF;
  PERFORM public.test_pass_r71_reset('full reset does not delete/regenerate matches', format('count=%s', v_preserved));

  -- Standings empty after full reset.
  SELECT count(*)::integer INTO v_pts_a
  FROM public.tournament_matches
  WHERE tournament_id = v_tournament
    AND phase = 'group'
    AND home_score IS NOT NULL;
  IF v_pts_a <> 0 THEN
    PERFORM public.test_fail_r71_reset('standings after full reset', format('scored rows=%s', v_pts_a));
    RAISE EXCEPTION 'FAIL standings full';
  END IF;
  PERFORM public.test_pass_r71_reset('standings after full reset', 'no scored group matches');

  -- Confirmation required
  BEGIN
    PERFORM public.reset_tournament_results_to_unplayed(v_tournament, false);
    PERFORM public.test_fail_r71_reset('full reset requires confirm', 'unconfirmed succeeded');
    RAISE EXCEPTION 'FAIL confirm';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM ILIKE '%confirmation%' OR SQLSTATE = '22023' THEN
      PERFORM public.test_pass_r71_reset('full reset requires confirm', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71_reset('full reset requires confirm', SQLERRM);
      RAISE;
    END IF;
  END;

  -- -----------------------------------------------------------------------
  -- 6) Completed tournament blocks reset
  -- -----------------------------------------------------------------------
  -- Put a result back so reset would have work to do.
  UPDATE public.tournament_matches
  SET home_score = 1, away_score = 0, status = 'completed', row_version = row_version + 1
  WHERE id = v_group_match_b;

  UPDATE public.tournaments
  SET status = 'completed', lifecycle_state = 'completed'
  WHERE id = v_tournament;

  SELECT row_version INTO v_row_version FROM public.tournament_matches WHERE id = v_group_match_b;
  BEGIN
    PERFORM public.reset_match_result_to_unplayed(v_group_match_b, v_row_version, false);
    PERFORM public.test_fail_r71_reset('completed blocks single reset', 'reset succeeded');
    RAISE EXCEPTION 'FAIL completed single';
  EXCEPTION WHEN check_violation OR OTHERS THEN
    IF SQLERRM ILIKE '%abgeschlossen%' OR SQLERRM ILIKE '%gesperrt%' OR SQLSTATE = '23514' THEN
      PERFORM public.test_pass_r71_reset('completed blocks single reset', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71_reset('completed blocks single reset', SQLERRM);
      RAISE;
    END IF;
  END;

  BEGIN
    PERFORM public.reset_tournament_results_to_unplayed(v_tournament, true);
    PERFORM public.test_fail_r71_reset('completed blocks full reset', 'reset succeeded');
    RAISE EXCEPTION 'FAIL completed full';
  EXCEPTION WHEN check_violation OR OTHERS THEN
    IF SQLERRM ILIKE '%abgeschlossen%' OR SQLERRM ILIKE '%gesperrt%' OR SQLSTATE = '23514' THEN
      PERFORM public.test_pass_r71_reset('completed blocks full reset', SQLERRM);
    ELSE
      PERFORM public.test_fail_r71_reset('completed blocks full reset', SQLERRM);
      RAISE;
    END IF;
  END;

  -- Result still present after blocked attempts.
  IF NOT EXISTS (
    SELECT 1 FROM public.tournament_matches
    WHERE id = v_group_match_b AND home_score = 1 AND away_score = 0 AND status = 'completed'
  ) THEN
    PERFORM public.test_fail_r71_reset('completed lock preserves results', 'result was cleared');
    RAISE EXCEPTION 'FAIL preserve under lock';
  END IF;
  PERFORM public.test_pass_r71_reset('completed lock preserves results under blocked reset', '1:0 intact');

  PERFORM set_config('request.jwt.claim.sub', '', true);
END
$$;
