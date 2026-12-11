-- Release 7.1.1 P1 — multi-field helper access contract (disposable PG17 only).
-- Re-applies the PREPARED multi-field SQL (idempotent) on top of the repo migrations
-- (earlier suites re-load older PREPARED helper RPC files), then asserts:
--   join table + RLS/grants, label uniqueness, issue (array + legacy wrapper),
--   renew copies all fields, exchange/resolve field_ids, server-enforced membership
--   on all helper mutation RPCs, single-field backward compatibility.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_setting('app.disposable_competition_test', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Refusing multi-field tests without disposable marker.';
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

-- Records a pass/fail and aborts the script on failure.
CREATE OR REPLACE FUNCTION public.test_r711_mf_check(p_name text, p_ok boolean, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1-1-multi-field', p_name, COALESCE(p_ok, false), COALESCE(p_detail, ''));
  IF NOT COALESCE(p_ok, false) THEN
    RAISE EXCEPTION 'FAIL %: %', p_name, p_detail;
  END IF;
END;
$$;

-- Runs p_sql and requires an error whose message contains p_expected.
CREATE OR REPLACE FUNCTION public.test_r711_mf_expect_error(
  p_name text,
  p_sql text,
  p_expected text
)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE p_sql;
  EXCEPTION WHEN OTHERS THEN
    PERFORM public.test_r711_mf_check(
      p_name,
      position(lower(p_expected) in lower(SQLERRM)) > 0,
      SQLERRM
    );
    RETURN;
  END;
  PERFORM public.test_r711_mf_check(p_name, false, 'no error raised');
END;
$$;

\i Release-7-1-1-Hotfix/PREPARED-20261210150000_helper_multi_field_access.sql

-- ---------------------------------------------------------------------------
-- 1) Schema, RLS, grants, indexes, function bodies
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_sig text;
  v_body text;
BEGIN
  PERFORM public.test_r711_mf_check(
    'join table exists with RLS',
    to_regclass('public.tournament_helper_token_fields') IS NOT NULL
      AND (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.tournament_helper_token_fields'::regclass),
    'tournament_helper_token_fields'
  );

  PERFORM public.test_r711_mf_check(
    'join table: no anon/service_role table grants',
    NOT has_table_privilege('anon', 'public.tournament_helper_token_fields', 'SELECT')
      AND NOT has_table_privilege('anon', 'public.tournament_helper_token_fields', 'INSERT')
      AND NOT has_table_privilege('service_role', 'public.tournament_helper_token_fields', 'SELECT')
      AND NOT has_table_privilege('service_role', 'public.tournament_helper_token_fields', 'INSERT')
      AND NOT has_table_privilege('authenticated', 'public.tournament_helper_token_fields', 'INSERT')
      AND has_table_privilege('authenticated', 'public.tournament_helper_token_fields', 'SELECT'),
    'authenticated SELECT only (RLS admin-select)'
  );

  PERFORM public.test_r711_mf_check(
    'join table: admin-select policy exists',
    EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'tournament_helper_token_fields'
        AND policyname = 'tournament_helper_token_fields_admin_select'
        AND cmd = 'SELECT'
    ),
    'policy'
  );

  PERFORM public.test_r711_mf_check(
    'old (tournament, field, label) unique index replaced by (tournament, label)',
    to_regclass('public.tournament_helper_tokens_active_field_label_uidx') IS NULL
      AND EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
          AND indexname = 'tournament_helper_tokens_active_label_uidx'
          AND indexdef LIKE '%(tournament_id, label)%'
          AND indexdef LIKE '%revoked_at IS NULL%'
      ),
    'index'
  );

  PERFORM public.test_r711_mf_check(
    'tournament_helper_tokens.field_id stays NOT NULL',
    (SELECT is_nullable = 'NO' FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'tournament_helper_tokens' AND column_name = 'field_id'),
    'field_id'
  );

  FOREACH v_sig IN ARRAY ARRAY[
    'helper_set_live_score(text,uuid,integer,integer,integer,integer,integer)',
    'helper_start_match(text,uuid,integer)',
    'helper_pause_resume_match(text,uuid,integer,boolean)',
    'helper_finish_match(text,uuid,integer,integer,integer,text,integer,integer)',
    'helper_reset_live_match_to_unplayed(text,uuid,integer)',
    'helper_start_extra_time(text,uuid,integer)'
  ]
  LOOP
    v_body := pg_get_functiondef(('public.' || v_sig)::regprocedure);
    PERFORM public.test_r711_mf_check(
      'membership check in ' || v_sig,
      position('helper_ctx_allows_field' in v_body) > 0
        AND position('v_ctx->>''field_id''' in v_body) = 0,
      'membership, no equality'
    );
    PERFORM public.test_r711_mf_check(
      'service_role-only EXECUTE ' || v_sig,
      NOT has_function_privilege('anon', 'public.' || v_sig, 'EXECUTE')
        AND NOT has_function_privilege('authenticated', 'public.' || v_sig, 'EXECUTE')
        AND has_function_privilege('service_role', 'public.' || v_sig, 'EXECUTE'),
      'grants'
    );
  END LOOP;

  PERFORM public.test_r711_mf_check(
    'exchange/resolve service_role-only and return field_ids',
    NOT has_function_privilege('anon', 'public.exchange_tournament_helper_token(text,text,integer)', 'EXECUTE')
      AND NOT has_function_privilege('authenticated', 'public.exchange_tournament_helper_token(text,text,integer)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.resolve_helper_session(text)', 'EXECUTE')
      AND NOT has_function_privilege('authenticated', 'public.resolve_helper_session(text)', 'EXECUTE')
      AND has_function_privilege('service_role', 'public.resolve_helper_session(text)', 'EXECUTE')
      AND position('field_ids' in pg_get_functiondef('public.exchange_tournament_helper_token(text,text,integer)'::regprocedure)) > 0
      AND position('field_ids' in pg_get_functiondef('public.resolve_helper_session(text)'::regprocedure)) > 0
      AND position('v_token.expires_at' in pg_get_functiondef('public.exchange_tournament_helper_token(text,text,integer)'::regprocedure)) > 0,
    'grants + bodies (session bind preserved)'
  );

  PERFORM public.test_r711_mf_check(
    'issue: multi function + legacy wrapper, authenticated only',
    to_regprocedure('public.issue_tournament_helper_token_multi(uuid,uuid[],text,text,timestamptz)') IS NOT NULL
      AND to_regprocedure('public.issue_tournament_helper_token(uuid,uuid,text,text,timestamptz)') IS NOT NULL
      AND NOT has_function_privilege('anon', 'public.issue_tournament_helper_token_multi(uuid,uuid[],text,text,timestamptz)', 'EXECUTE')
      AND has_function_privilege('authenticated', 'public.issue_tournament_helper_token_multi(uuid,uuid[],text,text,timestamptz)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.issue_tournament_helper_token(uuid,uuid,text,text,timestamptz)', 'EXECUTE'),
    'overloads'
  );

  PERFORM public.test_r711_mf_check(
    'helper_ctx_allows_field: membership + legacy fallback',
    public.helper_ctx_allows_field(
      '{"field_id":"00000000-0000-4000-8000-000000000001","field_ids":["00000000-0000-4000-8000-000000000001","00000000-0000-4000-8000-000000000002"]}'::jsonb,
      '00000000-0000-4000-8000-000000000002'::uuid)
    AND NOT public.helper_ctx_allows_field(
      '{"field_id":"00000000-0000-4000-8000-000000000001","field_ids":["00000000-0000-4000-8000-000000000001"]}'::jsonb,
      '00000000-0000-4000-8000-000000000002'::uuid)
    AND public.helper_ctx_allows_field(
      '{"field_id":"00000000-0000-4000-8000-000000000001"}'::jsonb,
      '00000000-0000-4000-8000-000000000001'::uuid)
    AND NOT public.helper_ctx_allows_field(
      '{"field_id":"00000000-0000-4000-8000-000000000001"}'::jsonb,
      '00000000-0000-4000-8000-000000000002'::uuid)
    AND NOT public.helper_ctx_allows_field('{"field_ids":[]}'::jsonb, '00000000-0000-4000-8000-000000000001'::uuid)
    AND NOT public.helper_ctx_allows_field('{"field_ids":["00000000-0000-4000-8000-000000000001"]}'::jsonb, NULL),
    'unit'
  );
END
$$;

-- ---------------------------------------------------------------------------
-- 2) Fixture + behaviour
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_manager uuid := '11111111-1111-4111-8111-111111111173';
  v_role_id uuid;
  v_tournament uuid;
  v_foreign_tournament uuid;
  v_field_a uuid;
  v_field_b uuid;
  v_field_c uuid;
  v_field_d uuid;
  v_field_foreign uuid;
  v_app uuid[] := ARRAY[]::uuid[];
  v_match_a uuid;
  v_match_b uuid;
  v_match_c uuid;
  v_match_d uuid;
  v_issue jsonb;
  v_exchange jsonb;
  v_resolve jsonb;
  v_renew jsonb;
  v_token_multi uuid;
  v_token_single uuid;
  v_token_renewed uuid;
  v_hash_multi text := encode(sha256('mf-hash-multi'::bytea), 'hex');
  v_hash_single text := encode(sha256('mf-hash-single'::bytea), 'hex');
  v_hash_renew text := encode(sha256('mf-hash-renew'::bytea), 'hex');
  v_hash_rot text := encode(sha256('mf-hash-rot'::bytea), 'hex');
  v_hash_rot2 text := encode(sha256('mf-hash-rot2'::bytea), 'hex');
  v_sess_multi text := encode(sha256('mf-sess-multi'::bytea), 'hex');
  v_sess_single text := encode(sha256('mf-sess-single'::bytea), 'hex');
  v_sess_renewed text := encode(sha256('mf-sess-renewed'::bytea), 'hex');
  v_res jsonb;
  v_count integer;
  v_primary uuid;
  v_i integer;
BEGIN
  INSERT INTO auth.users (id) VALUES (v_manager) ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.profiles (id, email)
  VALUES (v_manager, 'multi-field-mgr@disposable.test')
  ON CONFLICT (id) DO NOTHING;
  SELECT id INTO v_role_id FROM public.rbac_roles WHERE key = 'TOURNAMENT_MANAGER' LIMIT 1;
  IF v_role_id IS NOT NULL THEN
    INSERT INTO public.rbac_user_roles (user_id, role_id)
    VALUES (v_manager, v_role_id)
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.tournaments (slug, name, age_group, date)
  VALUES ('contract-r711-multi-field', 'contract-r711-multi-field', 'U13', DATE '2026-12-10')
  RETURNING id INTO v_tournament;
  INSERT INTO public.tournaments (slug, name, age_group, date)
  VALUES ('contract-r711-multi-field-foreign', 'contract-r711-multi-field-foreign', 'U13', DATE '2026-12-11')
  RETURNING id INTO v_foreign_tournament;

  -- sort_order: A=3, B=2, C=1 → primary of {A,B,C} is C; of {A,B} is B.
  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Feld A', 3) RETURNING id INTO v_field_a;
  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Feld B', 2) RETURNING id INTO v_field_b;
  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Feld C', 1) RETURNING id INTO v_field_c;
  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_foreign_tournament, 'Foreign Feld', 1) RETURNING id INTO v_field_foreign;

  FOR v_i IN 1..8 LOOP
    INSERT INTO public.applications (tournament_id, status, contact_email, club_name, team_name, age_group)
    VALUES (v_tournament, 'accepted', format('mf%s@example.test', v_i), format('Club %s', v_i), format('Team %s', v_i), 'U13')
    RETURNING id INTO v_primary;
    v_app := v_app || v_primary;
  END LOOP;

  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field_a, v_app[1], v_app[2],
    'group', 'scheduled', 1, timezone('UTC', now()) + interval '10 minutes', 12, 1
  ) RETURNING id INTO v_match_a;
  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field_b, v_app[3], v_app[4],
    'group', 'scheduled', 2, timezone('UTC', now()) + interval '10 minutes', 12, 1
  ) RETURNING id INTO v_match_b;
  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field_c, v_app[5], v_app[6],
    'group', 'scheduled', 3, timezone('UTC', now()) + interval '10 minutes', 12, 1
  ) RETURNING id INTO v_match_c;

  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);

  -- A) Multi-field issue (fields given out of order, duplicate id tolerated)
  v_issue := public.issue_tournament_helper_token_multi(
    v_tournament, ARRAY[v_field_a, v_field_b, v_field_b], 'Helfer Mehrfeld', v_hash_multi,
    clock_timestamp() + interval '6 hours'
  );
  v_token_multi := (v_issue->>'token_id')::uuid;
  SELECT field_id INTO v_primary FROM public.tournament_helper_tokens WHERE id = v_token_multi;
  SELECT count(*) INTO v_count FROM public.tournament_helper_token_fields WHERE token_id = v_token_multi;
  PERFORM public.test_r711_mf_check(
    'issue multi-field: primary = lowest sort_order, 2 join rows',
    v_primary = v_field_b AND v_count = 2
      AND (v_issue->>'field_id')::uuid = v_field_b
      AND jsonb_array_length(v_issue->'field_ids') = 2,
    v_issue::text
  );

  -- B) Exchange returns field_id (primary) + field_ids
  v_exchange := public.exchange_tournament_helper_token(v_hash_multi, v_sess_multi, 3600);
  PERFORM public.test_r711_mf_check(
    'exchange returns primary field_id + field_ids',
    (v_exchange->>'field_id')::uuid = v_field_b
      AND jsonb_typeof(v_exchange->'field_ids') = 'array'
      AND v_exchange->'field_ids' @> to_jsonb(ARRAY[v_field_a, v_field_b]::text[])
      AND jsonb_array_length(v_exchange->'field_ids') = 2,
    v_exchange::text
  );
  v_resolve := public.resolve_helper_session(v_sess_multi);
  PERFORM public.test_r711_mf_check(
    'resolve returns primary field_id + field_ids',
    (v_resolve->>'field_id')::uuid = v_field_b
      AND jsonb_array_length(v_resolve->'field_ids') = 2
      AND (v_resolve->>'expires_at')::timestamptz = (v_resolve->>'token_expires_at')::timestamptz,
    v_resolve::text
  );

  -- C) Membership: both granted fields work, ungranted field is denied
  v_res := public.helper_start_match(v_sess_multi, v_match_a, 1);
  PERFORM public.test_r711_mf_check('multi: start on granted field A', v_res->>'status' = 'live', v_res::text);
  v_res := public.helper_set_live_score(v_sess_multi, v_match_a, 2, 1, 0, NULL, NULL);
  PERFORM public.test_r711_mf_check('multi: live score on granted field A', (v_res->>'ok')::boolean, v_res::text);
  v_res := public.helper_start_match(v_sess_multi, v_match_b, 1);
  PERFORM public.test_r711_mf_check('multi: start on granted field B', v_res->>'status' = 'live', v_res::text);
  v_res := public.helper_pause_resume_match(v_sess_multi, v_match_b, 2, true);
  PERFORM public.test_r711_mf_check('multi: pause on granted field B', (v_res->>'ok')::boolean, v_res::text);
  v_res := public.helper_pause_resume_match(v_sess_multi, v_match_b, 3, false);
  PERFORM public.test_r711_mf_check('multi: resume on granted field B', (v_res->>'ok')::boolean, v_res::text);
  v_res := public.helper_reset_live_match_to_unplayed(v_sess_multi, v_match_b, 4);
  PERFORM public.test_r711_mf_check(
    'multi: live reset on granted field B',
    EXISTS (SELECT 1 FROM public.tournament_matches WHERE id = v_match_b AND status = 'scheduled'),
    v_res::text
  );
  v_res := public.helper_finish_match(v_sess_multi, v_match_a, 3);
  PERFORM public.test_r711_mf_check(
    'multi: finish on granted field A',
    v_res->>'status' = 'completed'
      AND EXISTS (SELECT 1 FROM public.tournament_matches WHERE id = v_match_a AND status = 'completed'),
    v_res::text
  );

  PERFORM public.test_r711_mf_expect_error(
    'multi: ungranted field C denied (start)',
    format('SELECT public.helper_start_match(%L, %L, 1)', v_sess_multi, v_match_c),
    'Field scope violation'
  );
  PERFORM public.test_r711_mf_expect_error(
    'multi: ungranted field C denied (live score)',
    format('SELECT public.helper_set_live_score(%L, %L, 1, 1, 0, NULL, NULL)', v_sess_multi, v_match_c),
    'Field scope violation'
  );
  PERFORM public.test_r711_mf_expect_error(
    'multi: ungranted field C denied (reset)',
    format('SELECT public.helper_reset_live_match_to_unplayed(%L, %L, 1)', v_sess_multi, v_match_c),
    'Field scope violation'
  );
  PERFORM public.test_r711_mf_expect_error(
    'multi: ungranted field C denied (finish)',
    format('SELECT public.helper_finish_match(%L, %L, 1)', v_sess_multi, v_match_c),
    'Field scope violation'
  );
  PERFORM public.test_r711_mf_expect_error(
    'multi: ungranted field C denied (pause)',
    format('SELECT public.helper_pause_resume_match(%L, %L, 1, true)', v_sess_multi, v_match_c),
    'Field scope violation'
  );
  PERFORM public.test_r711_mf_expect_error(
    'multi: ungranted field C denied (extra time)',
    format('SELECT public.helper_start_extra_time(%L, %L, 1)', v_sess_multi, v_match_c),
    'Field scope violation'
  );

  -- D) Fields added later get NO automatic rights
  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Feld D (später)', 0) RETURNING id INTO v_field_d;
  INSERT INTO public.tournament_matches (
    tournament_id, field_id, home_application_id, away_application_id,
    phase, status, sort_order, scheduled_at, duration_minutes, row_version
  ) VALUES (
    v_tournament, v_field_d, v_app[7], v_app[8],
    'group', 'scheduled', 4, timezone('UTC', now()) + interval '10 minutes', 12, 1
  ) RETURNING id INTO v_match_d;
  v_resolve := public.resolve_helper_session(v_sess_multi);
  PERFORM public.test_r711_mf_check(
    'later-added field is not granted',
    jsonb_array_length(v_resolve->'field_ids') = 2
      AND NOT (v_resolve->'field_ids' @> to_jsonb(ARRAY[v_field_d]::text[])),
    v_resolve::text
  );
  PERFORM public.test_r711_mf_expect_error(
    'later-added field D denied',
    format('SELECT public.helper_start_match(%L, %L, 1)', v_sess_multi, v_match_d),
    'Field scope violation'
  );

  -- E) Single-field backward compatibility via the old signature
  PERFORM public.test_r711_mf_check(
    'legacy wrapper issues one-field token',
    (SELECT (public.issue_tournament_helper_token(
      v_tournament, v_field_c, 'Helfer Einzel', v_hash_single, clock_timestamp() + interval '1 hour'
    ))->>'ok') = 'true',
    'wrapper'
  );
  SELECT id INTO v_token_single FROM public.tournament_helper_tokens WHERE token_hash = v_hash_single;
  SELECT count(*) INTO v_count FROM public.tournament_helper_token_fields WHERE token_id = v_token_single;
  PERFORM public.test_r711_mf_check(
    'legacy wrapper: primary = field, exactly one join row',
    v_count = 1
      AND (SELECT field_id FROM public.tournament_helper_tokens WHERE id = v_token_single) = v_field_c,
    'count=' || v_count
  );
  v_exchange := public.exchange_tournament_helper_token(v_hash_single, v_sess_single, 3600);
  PERFORM public.test_r711_mf_check(
    'single-field: field_ids = [field_id]',
    (v_exchange->>'field_id')::uuid = v_field_c
      AND jsonb_array_length(v_exchange->'field_ids') = 1
      AND (v_exchange->'field_ids'->>0)::uuid = v_field_c,
    v_exchange::text
  );
  v_res := public.helper_start_match(v_sess_single, v_match_c, 1);
  PERFORM public.test_r711_mf_check('single: start on own field', v_res->>'status' = 'live', v_res::text);
  PERFORM public.test_r711_mf_expect_error(
    'single: other field B denied',
    format('SELECT public.helper_start_match(%L, %L, 1)', v_sess_single, v_match_b),
    'Field scope violation'
  );

  -- F) Raw legacy insert (old code path) still gets its primary join row
  INSERT INTO public.tournament_helper_tokens (
    tournament_id, field_id, label, token_hash, expires_at, created_by
  ) VALUES (
    v_tournament, v_field_a, 'Legacy Raw', encode(sha256('mf-legacy'::bytea), 'hex'), now() + interval '1 hour', v_manager
  );
  PERFORM public.test_r711_mf_check(
    'legacy raw token insert mirrors primary field into join table',
    EXISTS (
      SELECT 1 FROM public.tournament_helper_token_fields tf
      JOIN public.tournament_helper_tokens t ON t.id = tf.token_id
      WHERE t.token_hash = encode(sha256('mf-legacy'::bytea), 'hex') AND tf.field_id = v_field_a
    ),
    'trigger'
  );

  -- G) Validation: >= 1 field, fields must belong to tournament
  PERFORM public.test_r711_mf_expect_error(
    'issue requires at least one field (empty array)',
    format('SELECT public.issue_tournament_helper_token_multi(%L, ARRAY[]::uuid[], %L, %L, now() + interval ''1 hour'')',
      v_tournament, 'Leer', encode(sha256('mf-empty'::bytea), 'hex')),
    'At least one field'
  );
  PERFORM public.test_r711_mf_expect_error(
    'issue rejects field of another tournament',
    format('SELECT public.issue_tournament_helper_token_multi(%L, ARRAY[%L, %L]::uuid[], %L, %L, now() + interval ''1 hour'')',
      v_tournament, v_field_a, v_field_foreign, 'Fremd', encode(sha256('mf-foreign'::bytea), 'hex')),
    'Field does not belong to tournament'
  );
  PERFORM public.test_r711_mf_check(
    'rejected issue left no token behind',
    NOT EXISTS (SELECT 1 FROM public.tournament_helper_tokens WHERE token_hash IN (encode(sha256('mf-empty'::bytea), 'hex'), encode(sha256('mf-foreign'::bytea), 'hex'))),
    'no rows'
  );

  -- H) Label unique per tournament among active tokens (rotate semantics)
  PERFORM public.issue_tournament_helper_token_multi(
    v_tournament, ARRAY[v_field_a]::uuid[], 'Rotiere', v_hash_rot, clock_timestamp() + interval '1 hour'
  );
  PERFORM public.issue_tournament_helper_token_multi(
    v_tournament, ARRAY[v_field_b, v_field_c]::uuid[], 'Rotiere', v_hash_rot2, clock_timestamp() + interval '1 hour'
  );
  SELECT count(*) INTO v_count
  FROM public.tournament_helper_tokens
  WHERE tournament_id = v_tournament AND label = 'Rotiere' AND revoked_at IS NULL;
  PERFORM public.test_r711_mf_check(
    'same label across different fields rotates (1 active)',
    v_count = 1
      AND (SELECT revoked_at IS NOT NULL FROM public.tournament_helper_tokens WHERE token_hash = v_hash_rot),
    'active=' || v_count
  );
  PERFORM public.test_r711_mf_expect_error(
    'unique active label per tournament enforced by index',
    format('INSERT INTO public.tournament_helper_tokens (tournament_id, field_id, label, token_hash, expires_at) VALUES (%L, %L, %L, %L, now() + interval ''1 hour'')',
      v_tournament, v_field_a, 'Rotiere', encode(sha256('mf-dup'::bytea), 'hex')),
    'tournament_helper_tokens_active_label_uidx'
  );

  -- I) Renew copies ALL granted fields; old token/session dead
  v_renew := public.renew_tournament_helper_token(v_token_multi, v_hash_renew, clock_timestamp() + interval '6 hours');
  v_token_renewed := (v_renew->>'token_id')::uuid;
  SELECT count(*) INTO v_count FROM public.tournament_helper_token_fields WHERE token_id = v_token_renewed;
  PERFORM public.test_r711_mf_check(
    'renew copies all join rows',
    v_count = 2
      AND (v_renew->>'field_id')::uuid = v_field_b
      AND jsonb_array_length(v_renew->'field_ids') = 2
      AND EXISTS (SELECT 1 FROM public.tournament_helper_token_fields WHERE token_id = v_token_renewed AND field_id = v_field_a)
      AND EXISTS (SELECT 1 FROM public.tournament_helper_token_fields WHERE token_id = v_token_renewed AND field_id = v_field_b),
    v_renew::text
  );
  PERFORM public.test_r711_mf_expect_error(
    'renew: old multi-field session no longer resolves',
    format('SELECT public.resolve_helper_session(%L)', v_sess_multi),
    'Session invalid'
  );
  v_exchange := public.exchange_tournament_helper_token(v_hash_renew, v_sess_renewed, 3600);
  PERFORM public.test_r711_mf_check(
    'renewed token exchange returns both fields',
    jsonb_array_length(v_exchange->'field_ids') = 2,
    v_exchange::text
  );
  v_res := public.helper_start_match(
    v_sess_renewed,
    v_match_b,
    (SELECT row_version FROM public.tournament_matches WHERE id = v_match_b)
  );
  PERFORM public.test_r711_mf_check('renewed multi token: start on granted field B', v_res->>'status' = 'live', v_res::text);

  -- J) Join rows cascade with the token
  DELETE FROM public.tournament_helper_tokens WHERE id = v_token_renewed;
  PERFORM public.test_r711_mf_check(
    'join rows cascade on token delete',
    NOT EXISTS (SELECT 1 FROM public.tournament_helper_token_fields WHERE token_id = v_token_renewed),
    'cascade'
  );
END
$$;
