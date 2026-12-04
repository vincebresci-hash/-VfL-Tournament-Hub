-- Disposable PostgreSQL checks for rotate_participation_cancellation_token.
-- Grants, SECURITY DEFINER, and atomic revoke-then-insert against a real accepted
-- application. Never runs against a hosted database.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_setting('app.disposable_competition_test', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Refusing rotate token tests without the disposable marker.';
  END IF;
  IF inet_server_addr() <> '127.0.0.1'::inet THEN
    RAISE EXCEPTION 'Refusing non-localhost server %', inet_server_addr();
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.test_pass_rotate(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('rotate-token', p_name, true, p_detail);
END;
$$;

CREATE OR REPLACE FUNCTION public.test_fail_rotate(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('rotate-token', p_name, false, p_detail);
END;
$$;

DO $$
DECLARE
  v_fn text := 'public.rotate_participation_cancellation_token(uuid,text,timestamp with time zone)';
  v_def text;
BEGIN
  IF to_regprocedure(v_fn) IS NULL THEN
    PERFORM public.test_fail_rotate('function exists', 'missing');
    RAISE EXCEPTION 'FAIL rotate RPC missing';
  END IF;

  IF NOT has_function_privilege('authenticated', v_fn, 'EXECUTE')
    OR has_function_privilege('anon', v_fn, 'EXECUTE')
    OR has_function_privilege('service_role', v_fn, 'EXECUTE')
    OR has_function_privilege('public', v_fn, 'EXECUTE')
  THEN
    PERFORM public.test_fail_rotate('function grants', 'unexpected EXECUTE');
    RAISE EXCEPTION 'FAIL rotate RPC grants';
  END IF;

  IF has_table_privilege('anon', 'public.secure_access_tokens', 'UPDATE')
    OR has_table_privilege('authenticated', 'public.secure_access_tokens', 'UPDATE')
    OR has_table_privilege('anon', 'public.secure_access_tokens', 'INSERT')
    OR has_table_privilege('authenticated', 'public.secure_access_tokens', 'INSERT')
  THEN
    PERFORM public.test_fail_rotate('table grants', 'session roles must not write tokens');
    RAISE EXCEPTION 'FAIL secure_access_tokens table grants';
  END IF;

  v_def := pg_get_functiondef(v_fn::regprocedure);
  IF position('SECURITY DEFINER' IN v_def) = 0
    OR position('has_rbac_permission' IN v_def) = 0
    OR position('SET revoked_at' IN v_def) = 0
    OR position('INSERT INTO public.secure_access_tokens' IN v_def) = 0
  THEN
    PERFORM public.test_fail_rotate('function body', 'missing DEFINER/RBAC/rotate steps');
    RAISE EXCEPTION 'FAIL rotate RPC body';
  END IF;

  IF position('SET revoked_at' IN v_def) > position('INSERT INTO public.secure_access_tokens' IN v_def) THEN
    PERFORM public.test_fail_rotate('atomic order', 'insert before revoke');
    RAISE EXCEPTION 'FAIL rotate RPC order';
  END IF;

  PERFORM public.test_pass_rotate('function grants and body', 'authenticated-only EXECUTE; no table grants');
END
$$;

DO $$
DECLARE
  v_tournament uuid;
  v_application uuid;
  v_old_hash text := repeat('a', 64);
  v_new_hash text := repeat('b', 64);
  v_manager uuid := '11111111-1111-4111-8111-111111111111';
  v_neither uuid := '44444444-4444-4444-8444-444444444444';
  v_expires timestamptz := timezone('UTC', now()) + interval '30 days';
  v_id uuid;
  v_active integer;
  v_revoked integer;
BEGIN
  IF to_regprocedure('public.test_new_tournament(text)') IS NULL THEN
    PERFORM public.test_fail_rotate('fixture helper', 'test_new_tournament missing');
    RAISE EXCEPTION 'FAIL rotate fixture helper missing';
  END IF;

  -- The shared manager fixture is TOURNAMENT_MANAGER only. Rotation requires
  -- applications.decide or cancellations.manage; attach APPLICATION_MANAGER.
  INSERT INTO public.rbac_user_roles (user_id, role_id)
  SELECT v_manager, id
  FROM public.rbac_roles
  WHERE key = 'APPLICATION_MANAGER'
  ON CONFLICT DO NOTHING;

  v_tournament := public.test_new_tournament('rotate-token');

  INSERT INTO public.applications (
    tournament_id, status, contact_email, club_name, team_name, age_group
  )
  VALUES (
    v_tournament,
    'accepted',
    'rotate-token@example.test',
    'Rotate Club',
    'Rotate Team',
    'U12'
  )
  RETURNING id INTO v_application;

  INSERT INTO public.secure_access_tokens (
    application_id, purpose, token_hash, expires_at, pending_activation
  )
  VALUES (
    v_application,
    'cancellation',
    v_old_hash,
    v_expires,
    false
  );

  BEGIN
    PERFORM set_config('request.jwt.claim.sub', v_neither::text, true);
    PERFORM public.rotate_participation_cancellation_token(
      v_application, v_new_hash, v_expires
    );
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM public.test_fail_rotate('rbac deny', 'unauthorized rotate succeeded');
    RAISE EXCEPTION 'FAIL unauthorized rotate succeeded';
  EXCEPTION WHEN OTHERS THEN
    PERFORM set_config('request.jwt.claim.sub', '', true);
    IF SQLERRM ILIKE '%admin required%' OR SQLERRM ILIKE '%permission%' THEN
      PERFORM public.test_pass_rotate('rbac deny', SQLERRM);
    ELSE
      PERFORM public.test_fail_rotate('rbac deny', SQLERRM);
      RAISE;
    END IF;
  END;

  PERFORM set_config('request.jwt.claim.sub', v_manager::text, true);
  v_id := public.rotate_participation_cancellation_token(
    v_application, v_new_hash, v_expires
  );
  PERFORM set_config('request.jwt.claim.sub', '', true);

  IF v_id IS NULL THEN
    PERFORM public.test_fail_rotate('rotate returns id', 'null');
    RAISE EXCEPTION 'FAIL rotate returned null';
  END IF;

  SELECT count(*)::integer INTO v_active
  FROM public.secure_access_tokens
  WHERE application_id = v_application
    AND purpose = 'cancellation'
    AND revoked_at IS NULL
    AND pending_activation = false
    AND token_hash = v_new_hash;

  SELECT count(*)::integer INTO v_revoked
  FROM public.secure_access_tokens
  WHERE application_id = v_application
    AND purpose = 'cancellation'
    AND token_hash = v_old_hash
    AND revoked_at IS NOT NULL;

  IF v_active <> 1 OR v_revoked <> 1 THEN
    PERFORM public.test_fail_rotate(
      'atomic replace',
      format('active=%s revoked_old=%s', v_active, v_revoked)
    );
    RAISE EXCEPTION 'FAIL rotate left inconsistent tokens';
  END IF;

  PERFORM public.test_pass_rotate(
    'atomic replace of active token',
    format('new id %s; old hash revoked', v_id)
  );
END
$$;
