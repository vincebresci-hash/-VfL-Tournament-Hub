-- Release 7.1.1 — isolated session-bind contract (disposable PG17 only).
-- Applies prepared RPC-only SQL, then asserts session.expires_at == token.expires_at.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_setting('app.disposable_competition_test', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Refusing session-bind tests without disposable marker.';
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

CREATE OR REPLACE FUNCTION public.test_pass_r711_bind(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1-1-session-bind', p_name, true, p_detail);
END;
$$;

CREATE OR REPLACE FUNCTION public.test_fail_r711_bind(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('release-7-1-1-session-bind', p_name, false, p_detail);
END;
$$;

\i Release-7-1-1-Hotfix/PREPARED-20261208190000_helper_token_session_bind.sql

DO $$
DECLARE
  v_body text;
  v_grants integer;
BEGIN
  v_body := pg_get_functiondef('public.exchange_tournament_helper_token(text,text,integer)'::regprocedure);
  IF position('v_token.expires_at' in v_body) = 0 THEN
    PERFORM public.test_fail_r711_bind('exchange body binds token.expires_at', 'missing');
    RAISE EXCEPTION 'FAIL exchange body';
  END IF;
  PERFORM public.test_pass_r711_bind('exchange body binds token.expires_at', 'ok');

  v_body := pg_get_functiondef('public.resolve_helper_session(text)'::regprocedure);
  IF position('token_expires_at' in v_body) = 0 OR position('token_created_at' in v_body) = 0 THEN
    PERFORM public.test_fail_r711_bind('resolve returns token window fields', 'missing');
    RAISE EXCEPTION 'FAIL resolve body';
  END IF;
  PERFORM public.test_pass_r711_bind('resolve returns token window fields', 'ok');

  SELECT count(*) INTO v_grants
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name IN ('tournament_helper_tokens', 'tournament_helper_sessions')
    AND grantee = 'service_role'
    AND privilege_type IN ('SELECT', 'UPDATE', 'INSERT', 'DELETE');
  IF v_grants > 0 THEN
    PERFORM public.test_fail_r711_bind('no service_role table DML grants', 'grants=' || v_grants);
    RAISE EXCEPTION 'FAIL unexpected service_role table grants';
  END IF;
  PERFORM public.test_pass_r711_bind('no service_role table DML grants', 'ok');
END
$$;

DO $$
DECLARE
  v_manager uuid := '11111111-1111-4111-8111-111111111171';
  v_tournament uuid;
  v_field uuid;
  v_token_hash text := repeat('e', 64);
  v_session_hash text := repeat('f', 64);
  v_session_hash2 text := repeat('1', 64);
  v_issue jsonb;
  v_exchange jsonb;
  v_token_id uuid;
  v_token_expires timestamptz;
  v_session_expires timestamptz;
  v_role_id uuid;
BEGIN
  INSERT INTO auth.users (id)
  VALUES (v_manager)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, email)
  VALUES (v_manager, 'session-bind-mgr@disposable.test')
  ON CONFLICT (id) DO NOTHING;

  SELECT id INTO v_role_id FROM public.rbac_roles WHERE key = 'TOURNAMENT_MANAGER' LIMIT 1;
  IF v_role_id IS NOT NULL THEN
    INSERT INTO public.rbac_user_roles (user_id, role_id)
    VALUES (v_manager, v_role_id)
    ON CONFLICT DO NOTHING;
  END IF;

  IF to_regprocedure('public.test_new_tournament(text)') IS NOT NULL THEN
    v_tournament := public.test_new_tournament('contract-r711-session-bind');
  ELSE
    INSERT INTO public.tournaments (slug, name, age_group, date)
    VALUES (
      'contract-r711-session-bind',
      'contract-r711-session-bind',
      'U13',
      DATE '2026-12-09'
    )
    RETURNING id INTO v_tournament;
  END IF;

  INSERT INTO public.tournament_fields (tournament_id, name, sort_order)
  VALUES (v_tournament, 'Feld Bind', 1)
  RETURNING id INTO v_field;

  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
  v_issue := public.issue_tournament_helper_token(
    v_tournament, v_field, 'Bind 12h', v_token_hash, clock_timestamp() + interval '12 hours'
  );
  IF COALESCE((v_issue->>'ok')::boolean, false) IS NOT TRUE THEN
    PERFORM public.test_fail_r711_bind('issue 12h token', coalesce(v_issue::text, 'null'));
    RAISE EXCEPTION 'FAIL issue';
  END IF;
  v_token_id := (v_issue->>'token_id')::uuid;
  SELECT expires_at INTO v_token_expires FROM public.tournament_helper_tokens WHERE id = v_token_id;
  PERFORM public.test_pass_r711_bind('issue 12h token', v_token_expires::text);

  -- Short TTL request must still bind to absolute token expiry.
  v_exchange := public.exchange_tournament_helper_token(v_token_hash, v_session_hash, 300);
  SELECT expires_at INTO v_session_expires
  FROM public.tournament_helper_sessions WHERE session_hash = v_session_hash;

  IF v_session_expires IS DISTINCT FROM v_token_expires THEN
    PERFORM public.test_fail_r711_bind(
      '12h session binds to token.expires_at',
      format('session=%s token=%s', v_session_expires, v_token_expires)
    );
    RAISE EXCEPTION 'FAIL bind';
  END IF;
  IF (v_exchange->>'token_expires_at') IS NULL THEN
    PERFORM public.test_fail_r711_bind('exchange token_expires_at field', v_exchange::text);
    RAISE EXCEPTION 'FAIL exchange fields';
  END IF;
  PERFORM public.test_pass_r711_bind('12h session binds to token.expires_at', v_session_expires::text);

  PERFORM pg_sleep(0.05);
  v_exchange := public.exchange_tournament_helper_token(v_token_hash, v_session_hash2, 86400);
  SELECT expires_at INTO v_session_expires
  FROM public.tournament_helper_sessions WHERE session_hash = v_session_hash2;
  IF v_session_expires IS DISTINCT FROM v_token_expires THEN
    PERFORM public.test_fail_r711_bind('re-exchange does not extend window', v_session_expires::text);
    RAISE EXCEPTION 'FAIL re-exchange';
  END IF;
  PERFORM public.test_pass_r711_bind('re-exchange does not extend window', 'ok');

  UPDATE public.tournament_helper_tokens
  SET expires_at = clock_timestamp() - interval '1 second'
  WHERE id = v_token_id;
  BEGIN
    PERFORM public.exchange_tournament_helper_token(v_token_hash, repeat('2', 64), 3600);
    PERFORM public.test_fail_r711_bind('expired token rejected', 'accepted');
    RAISE EXCEPTION 'FAIL expired accepted';
  EXCEPTION WHEN OTHERS THEN
    PERFORM public.test_pass_r711_bind('expired token rejected', SQLERRM);
  END;
END
$$;
