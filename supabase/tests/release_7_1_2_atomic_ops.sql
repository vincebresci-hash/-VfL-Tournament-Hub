-- Release 7.1.2 P0 — atomic Module F / Module E RPCs (disposable cluster only).
-- Proves: migration presence, grants, atomic multi-row writes, rollback on stale
-- row_version / frozen match / missing membership, substitution membership in
-- the same transaction, idempotent knockout retry, audit without secrets.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_setting('app.disposable_competition_test', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Refusing Release 7.1.2 PG tests without disposable marker.';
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

CREATE OR REPLACE FUNCTION public.test_pass_r712(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1-2-atomic-ops', p_name, true, p_detail);
END;
$$;

CREATE OR REPLACE FUNCTION public.test_fail_r712(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1-2-atomic-ops', p_name, false, p_detail);
END;
$$;

DO $$
BEGIN
  IF to_regprocedure('public.apply_knockout_control_writes(uuid,jsonb)') IS NULL
    OR to_regprocedure('public.apply_emergency_schedule_patches(uuid,jsonb,jsonb)') IS NULL
  THEN
    PERFORM public.test_fail_r712('migrations applied', 'atomic ops RPCs missing');
    RAISE EXCEPTION 'FAIL 7.1.2 atomic RPCs missing';
  END IF;
  PERFORM public.test_pass_r712('migrations applied', 'atomic F/E RPCs present');
END
$$;

DO $$
BEGIN
  IF has_function_privilege('anon', 'public.apply_knockout_control_writes(uuid,jsonb)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.apply_emergency_schedule_patches(uuid,jsonb,jsonb)', 'EXECUTE')
  THEN
    PERFORM public.test_fail_r712('anon rpc grants', 'anon must not execute atomic ops RPCs');
    RAISE EXCEPTION 'FAIL anon rpc grants';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.apply_knockout_control_writes(uuid,jsonb)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.apply_knockout_control_writes(uuid,jsonb)', 'EXECUTE')
    OR NOT has_function_privilege('authenticated', 'public.apply_emergency_schedule_patches(uuid,jsonb,jsonb)', 'EXECUTE')
    OR NOT has_function_privilege('service_role', 'public.apply_emergency_schedule_patches(uuid,jsonb,jsonb)', 'EXECUTE')
  THEN
    PERFORM public.test_fail_r712('expected rpc grants', 'missing authenticated/service_role EXECUTE');
    RAISE EXCEPTION 'FAIL expected rpc grants';
  END IF;
  PERFORM public.test_pass_r712('grants', 'anon denied; authenticated and service_role allowed');
END
$$;

DO $$
DECLARE
  v_manager uuid := '12121212-1212-4121-8121-121212121212';
  v_neither uuid := '34343434-3434-4343-8343-343434343434';
  v_tournament uuid;
  v_field_a uuid;
  v_field_b uuid;
  v_group uuid;
  v_app_a uuid;
  v_app_b uuid;
  v_app_c uuid;
  v_app_d uuid;
  v_app_e uuid;
  v_member_a uuid;
  v_ko_sf uuid;
  v_ko_final uuid;
  v_group_match uuid;
  v_other_match uuid;
  v_live_match uuid;
  v_home uuid;
  v_away uuid;
  v_version integer;
  v_field uuid;
  v_status text;
  v_member_app uuid;
  v_audit integer;
  v_raised boolean;
BEGIN
  IF to_regprocedure('public.test_new_tournament(text)') IS NOT NULL THEN
    v_tournament := public.test_new_tournament('contract-r712-atomic-ops');
  ELSE
    INSERT INTO public.tournaments (slug, name, age_group, date)
    VALUES ('contract-r712-atomic-ops', 'contract-r712-atomic-ops', 'U13', DATE '2026-12-27')
    RETURNING id INTO v_tournament;
  END IF;

  INSERT INTO auth.users (id, email)
  VALUES (v_manager, 'r712-manager@disposable.test'), (v_neither, 'r712-neither@disposable.test')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, email)
  VALUES
    (v_manager, 'r712-manager@disposable.test'),
    (v_neither, 'r712-neither@disposable.test')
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
    (v_tournament, 'accepted', 'r712a@example.test', 'Club A', 'Team A', 'U13'),
    (v_tournament, 'accepted', 'r712b@example.test', 'Club B', 'Team B', 'U13'),
    (v_tournament, 'accepted', 'r712c@example.test', 'Club C', 'Team C', 'U13'),
    (v_tournament, 'accepted', 'r712d@example.test', 'Club D', 'Team D', 'U13'),
    (v_tournament, 'accepted', 'r712e@example.test', 'Club E', 'Team E', 'U13');
  SELECT id INTO v_app_a FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team A';
  SELECT id INTO v_app_b FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team B';
  SELECT id INTO v_app_c FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team C';
  SELECT id INTO v_app_d FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team D';
  SELECT id INTO v_app_e FROM public.applications WHERE tournament_id = v_tournament AND team_name = 'Team E';

  INSERT INTO public.tournament_groups (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Gruppe A', 1)
  RETURNING id INTO v_group;
  INSERT INTO public.tournament_group_members (group_id, application_id)
  VALUES (v_group, v_app_a)
  RETURNING id INTO v_member_a;
  INSERT INTO public.tournament_group_members (group_id, application_id)
  VALUES (v_group, v_app_b), (v_group, v_app_c), (v_group, v_app_d);

  INSERT INTO public.tournament_matches (
    tournament_id, group_id, field_id, home_application_id, away_application_id,
    phase, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_group, v_field_a, v_app_a, v_app_b,
    'group', 'scheduled', 1, TIMESTAMPTZ '2026-12-27 09:00:00+01', 12, 1
  ) RETURNING id INTO v_group_match;

  INSERT INTO public.tournament_matches (
    tournament_id, group_id, field_id, home_application_id, away_application_id,
    phase, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_group, v_field_b, v_app_c, v_app_d,
    'group', 'scheduled', 2, TIMESTAMPTZ '2026-12-27 09:00:00+01', 12, 1
  ) RETURNING id INTO v_other_match;

  INSERT INTO public.tournament_matches (
    tournament_id, group_id, field_id, home_application_id, away_application_id,
    phase, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_group, v_field_a, v_app_a, v_app_c,
    'group', 'live', 3, TIMESTAMPTZ '2026-12-27 10:00:00+01', 12, 1
  ) RETURNING id INTO v_live_match;

  INSERT INTO public.tournament_matches (
    tournament_id, field_id, phase, status, round, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field_a, 'knockout', 'scheduled', 'semifinal', 10,
    TIMESTAMPTZ '2026-12-27 12:00:00+01', 12, 1
  ) RETURNING id INTO v_ko_sf;

  INSERT INTO public.tournament_matches (
    tournament_id, field_id, phase, status, round, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field_b, 'knockout', 'scheduled', 'final', 11,
    TIMESTAMPTZ '2026-12-27 13:00:00+01', 12, 1
  ) RETURNING id INTO v_ko_final;

  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);

  -- Atomic KO qualification + winner slot in one call.
  PERFORM public.apply_knockout_control_writes(
    v_tournament,
    jsonb_build_array(
      jsonb_build_object(
        'id', v_ko_sf,
        'expected_row_version', 1,
        'home_application_id', v_app_a,
        'home_external_team_id', NULL,
        'away_application_id', v_app_b,
        'away_external_team_id', NULL
      ),
      jsonb_build_object(
        'id', v_ko_final,
        'expected_row_version', 1,
        'home_application_id', v_app_a,
        'home_external_team_id', NULL,
        'away_application_id', NULL,
        'away_external_team_id', NULL
      )
    )
  );

  SELECT home_application_id, away_application_id, row_version
    INTO v_home, v_away, v_version
  FROM public.tournament_matches WHERE id = v_ko_sf;
  IF v_home IS DISTINCT FROM v_app_a OR v_away IS DISTINCT FROM v_app_b OR v_version <> 2 THEN
    PERFORM public.test_fail_r712('atomic ko fill', 'semifinal was not written atomically');
    RAISE EXCEPTION 'FAIL atomic ko fill';
  END IF;
  SELECT home_application_id, row_version INTO v_home, v_version
  FROM public.tournament_matches WHERE id = v_ko_final;
  IF v_home IS DISTINCT FROM v_app_a OR v_version <> 2 THEN
    PERFORM public.test_fail_r712('atomic winner advance', 'final slot was not advanced');
    RAISE EXCEPTION 'FAIL atomic winner advance';
  END IF;
  PERFORM public.test_pass_r712('atomic ko fill and advance', 'both KO rows updated in one RPC');

  -- Idempotent retry with already-applied sides does not bump versions again.
  PERFORM public.apply_knockout_control_writes(
    v_tournament,
    jsonb_build_array(
      jsonb_build_object(
        'id', v_ko_sf,
        'expected_row_version', 1,
        'home_application_id', v_app_a,
        'home_external_team_id', NULL,
        'away_application_id', v_app_b,
        'away_external_team_id', NULL
      )
    )
  );
  SELECT row_version INTO v_version FROM public.tournament_matches WHERE id = v_ko_sf;
  IF v_version <> 2 THEN
    PERFORM public.test_fail_r712('ko idempotent retry', 'retry changed row_version');
    RAISE EXCEPTION 'FAIL ko idempotent retry';
  END IF;
  PERFORM public.test_pass_r712('ko idempotent retry', 'already-applied sides stay unchanged');

  -- Stale version on the second write rolls back the first write.
  v_raised := false;
  BEGIN
    PERFORM public.apply_knockout_control_writes(
      v_tournament,
      jsonb_build_array(
        jsonb_build_object(
          'id', v_ko_sf,
          'expected_row_version', 2,
          'home_application_id', v_app_c,
          'home_external_team_id', NULL,
          'away_application_id', v_app_d,
          'away_external_team_id', NULL
        ),
        jsonb_build_object(
          'id', v_ko_final,
          'expected_row_version', 1,
          'home_application_id', v_app_c,
          'home_external_team_id', NULL,
          'away_application_id', v_app_d,
          'away_external_team_id', NULL
        )
      )
    );
  EXCEPTION WHEN serialization_failure THEN
    v_raised := true;
  END;
  SELECT home_application_id, row_version INTO v_home, v_version
  FROM public.tournament_matches WHERE id = v_ko_sf;
  IF NOT v_raised OR v_home IS DISTINCT FROM v_app_a OR v_version <> 2 THEN
    PERFORM public.test_fail_r712('ko stale rollback', 'partial KO write survived a conflict');
    RAISE EXCEPTION 'FAIL ko stale rollback';
  END IF;
  PERFORM public.test_pass_r712('ko stale rollback', 'conflict rolled back the whole KO write set');

  -- Unauthorized user cannot write.
  PERFORM set_config('request.jwt.claim.sub', v_neither::text, true);
  v_raised := false;
  BEGIN
    PERFORM public.apply_emergency_schedule_patches(
      v_tournament,
      jsonb_build_array(
        jsonb_build_object(
          'match_id', v_group_match,
          'expected_row_version', 1,
          'field_id', v_field_b
        )
      ),
      NULL
    );
  EXCEPTION WHEN insufficient_privilege THEN
    v_raised := true;
  END;
  SELECT field_id INTO v_field FROM public.tournament_matches WHERE id = v_group_match;
  IF NOT v_raised OR v_field IS DISTINCT FROM v_field_a THEN
    PERFORM public.test_fail_r712('emergency authz', 'unauthorized emergency write succeeded');
    RAISE EXCEPTION 'FAIL emergency authz';
  END IF;
  PERFORM public.test_pass_r712('emergency authz', 'user without schedule.manage is denied');
  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);

  -- Partial optimize / move: two matches update together.
  PERFORM public.apply_emergency_schedule_patches(
    v_tournament,
    jsonb_build_array(
      jsonb_build_object(
        'match_id', v_group_match,
        'expected_row_version', 1,
        'field_id', v_field_b,
        'scheduled_at', '2026-12-27T10:30:00+01:00'
      ),
      jsonb_build_object(
        'match_id', v_other_match,
        'expected_row_version', 1,
        'field_id', v_field_a,
        'scheduled_at', '2026-12-27T10:30:00+01:00'
      )
    ),
    NULL
  );
  SELECT field_id, row_version INTO v_field, v_version FROM public.tournament_matches WHERE id = v_group_match;
  IF v_field IS DISTINCT FROM v_field_b OR v_version <> 2 THEN
    PERFORM public.test_fail_r712('atomic partial optimize', 'first patch missing');
    RAISE EXCEPTION 'FAIL atomic partial optimize first';
  END IF;
  SELECT field_id, row_version INTO v_field, v_version FROM public.tournament_matches WHERE id = v_other_match;
  IF v_field IS DISTINCT FROM v_field_a OR v_version <> 2 THEN
    PERFORM public.test_fail_r712('atomic partial optimize', 'second patch missing');
    RAISE EXCEPTION 'FAIL atomic partial optimize second';
  END IF;
  PERFORM public.test_pass_r712('atomic partial optimize', 'both emergency patches committed together');

  -- Frozen live match aborts the whole emergency set.
  v_raised := false;
  BEGIN
    PERFORM public.apply_emergency_schedule_patches(
      v_tournament,
      jsonb_build_array(
        jsonb_build_object(
          'match_id', v_other_match,
          'expected_row_version', 2,
          'field_id', v_field_b
        ),
        jsonb_build_object(
          'match_id', v_live_match,
          'expected_row_version', 1,
          'field_id', v_field_b
        )
      ),
      NULL
    );
  EXCEPTION WHEN check_violation OR invalid_parameter_value THEN
    v_raised := true;
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%Frozen match%' THEN
      v_raised := true;
    ELSE
      RAISE;
    END IF;
  END;
  SELECT field_id, row_version INTO v_field, v_version FROM public.tournament_matches WHERE id = v_other_match;
  IF NOT v_raised OR v_field IS DISTINCT FROM v_field_a OR v_version <> 2 THEN
    PERFORM public.test_fail_r712('frozen rollback', 'live freeze did not roll back sibling patch');
    RAISE EXCEPTION 'FAIL frozen rollback';
  END IF;
  PERFORM public.test_pass_r712('frozen rollback', 'frozen match aborted the emergency transaction');

  -- Substitution writes matches and membership in one transaction.
  PERFORM public.apply_emergency_schedule_patches(
    v_tournament,
    jsonb_build_array(
      jsonb_build_object(
        'match_id', v_group_match,
        'expected_row_version', 2,
        'home_application_id', v_app_e,
        'home_external_team_id', NULL
      )
    ),
    jsonb_build_object(
      'member_id', v_member_a,
      'application_id', v_app_e,
      'external_team_id', NULL
    )
  );
  SELECT home_application_id INTO v_home FROM public.tournament_matches WHERE id = v_group_match;
  SELECT application_id INTO v_member_app FROM public.tournament_group_members WHERE id = v_member_a;
  IF v_home IS DISTINCT FROM v_app_e OR v_member_app IS DISTINCT FROM v_app_e THEN
    PERFORM public.test_fail_r712('atomic substitution', 'match or membership was not updated');
    RAISE EXCEPTION 'FAIL atomic substitution';
  END IF;
  PERFORM public.test_pass_r712('atomic substitution', 'matches and membership committed together');

  -- Missing membership rolls back the match write.
  v_raised := false;
  BEGIN
    PERFORM public.apply_emergency_schedule_patches(
      v_tournament,
      jsonb_build_array(
        jsonb_build_object(
          'match_id', v_group_match,
          'expected_row_version', 3,
          'home_application_id', v_app_a,
          'home_external_team_id', NULL
        )
      ),
      jsonb_build_object(
        'member_id', '00000000-0000-4000-8000-000000000099',
        'application_id', v_app_a,
        'external_team_id', NULL
      )
    );
  EXCEPTION WHEN no_data_found THEN
    v_raised := true;
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%membership%' THEN
      v_raised := true;
    ELSE
      RAISE;
    END IF;
  END;
  SELECT home_application_id, row_version INTO v_home, v_version
  FROM public.tournament_matches WHERE id = v_group_match;
  SELECT application_id INTO v_member_app FROM public.tournament_group_members WHERE id = v_member_a;
  IF NOT v_raised OR v_home IS DISTINCT FROM v_app_e OR v_version <> 3 OR v_member_app IS DISTINCT FROM v_app_e THEN
    PERFORM public.test_fail_r712('substitution membership rollback', 'match write survived missing membership');
    RAISE EXCEPTION 'FAIL substitution membership rollback';
  END IF;
  PERFORM public.test_pass_r712('substitution membership rollback', 'missing membership rolled back match writes');

  SELECT count(*) INTO v_audit
  FROM public.tournament_control_audit
  WHERE tournament_id = v_tournament
    AND action IN ('apply_knockout_control_writes', 'apply_emergency_schedule_patches')
    AND payload::text NOT ILIKE '%token%'
    AND payload::text NOT ILIKE '%secret%';
  IF v_audit < 3 THEN
    PERFORM public.test_fail_r712('audit rows', 'expected atomic ops audit rows');
    RAISE EXCEPTION 'FAIL audit rows';
  END IF;
  PERFORM public.test_pass_r712('audit rows', 'atomic ops wrote audit rows without secrets');

  SELECT status INTO v_status FROM public.tournament_matches WHERE id = v_live_match;
  IF v_status IS DISTINCT FROM 'live' THEN
    PERFORM public.test_fail_r712('unchanged live match', 'live match status changed');
    RAISE EXCEPTION 'FAIL unchanged live match';
  END IF;
  PERFORM public.test_pass_r712('unchanged live match', 'frozen live match stayed live');
END
$$;
