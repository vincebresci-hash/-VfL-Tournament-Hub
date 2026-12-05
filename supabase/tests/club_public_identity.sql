-- Release 7.0.2 — club_public_identity RLS / SECURITY DEFINER contract
-- Disposable competition-postgres only. Never against hosted/production DBs.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_setting('app.disposable_competition_test', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Refusing club_public_identity tests without the disposable marker.';
  END IF;
  IF inet_server_addr() <> '127.0.0.1'::inet THEN
    RAISE EXCEPTION 'Refusing non-localhost server %', inet_server_addr();
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.test_pass_cpi(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('club-public-identity', p_name, true, p_detail);
END;
$$;

CREATE OR REPLACE FUNCTION public.test_fail_cpi(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('club-public-identity', p_name, false, p_detail);
END;
$$;

DO $$
DECLARE
  v_fn text := 'public.club_public_identity(uuid[])';
  v_def text;
  v_security boolean;
  v_config text;
BEGIN
  IF to_regprocedure(v_fn) IS NULL THEN
    PERFORM public.test_fail_cpi('function exists', 'missing');
    RAISE EXCEPTION 'FAIL club_public_identity missing';
  END IF;

  SELECT p.prosecdef, coalesce(pg_catalog.array_to_string(p.proconfig, ','), '')
  INTO v_security, v_config
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'club_public_identity';

  IF NOT v_security OR v_config NOT ILIKE '%search_path=public%' THEN
    PERFORM public.test_fail_cpi(
      'SECURITY DEFINER + search_path',
      format('prosecdef=%s config=%s', v_security, v_config)
    );
    RAISE EXCEPTION 'FAIL club_public_identity security metadata';
  END IF;
  PERFORM public.test_pass_cpi('SECURITY DEFINER + search_path', v_config);

  IF NOT has_function_privilege('anon', v_fn, 'EXECUTE')
    OR NOT has_function_privilege('authenticated', v_fn, 'EXECUTE')
    OR has_function_privilege('public', v_fn, 'EXECUTE')
  THEN
    PERFORM public.test_fail_cpi(
      'EXECUTE grants',
      format(
        'anon=%s auth=%s public=%s',
        has_function_privilege('anon', v_fn, 'EXECUTE'),
        has_function_privilege('authenticated', v_fn, 'EXECUTE'),
        has_function_privilege('public', v_fn, 'EXECUTE')
      )
    );
    RAISE EXCEPTION 'FAIL club_public_identity grants';
  END IF;
  PERFORM public.test_pass_cpi('EXECUTE grants anon+authenticated only', 'ok');

  v_def := pg_get_functiondef(v_fn::regprocedure);
  IF position('can_view_archived_tournament' IN v_def) = 0
    OR position('logo_url text' IN v_def) = 0
    OR position('RETURNS TABLE' IN v_def) = 0
    OR position('c.city' IN v_def) > 0
    OR position('c.website' IN v_def) > 0
    OR position('c.contact_phone' IN v_def) > 0
    OR position('c.created_by' IN v_def) > 0
  THEN
    PERFORM public.test_fail_cpi('return shape / visibility gate', left(v_def, 400));
    RAISE EXCEPTION 'FAIL club_public_identity return shape';
  END IF;
  PERFORM public.test_pass_cpi('Public columns only + visibility gate', 'id/name/logo_url');
END
$$;

DO $$
DECLARE
  v_club_public uuid := 'b1000000-0000-4000-8000-000000000001';
  v_club_archived uuid := 'b1000000-0000-4000-8000-000000000002';
  v_club_orphan uuid := 'b1000000-0000-4000-8000-000000000003';
  v_tour_public uuid := 'b1000000-0000-4000-8000-000000000011';
  v_tour_archived uuid := 'b1000000-0000-4000-8000-000000000012';
  v_app_public uuid := 'b1000000-0000-4000-8000-000000000021';
  v_app_archived uuid := 'b1000000-0000-4000-8000-000000000022';
  v_count integer;
  v_name text;
  v_logo text;
BEGIN
  INSERT INTO public.clubs (id, name, logo_url, city, website, contact_phone)
  VALUES
    (v_club_public, 'Public Fixture Club', 'https://cdn.example.test/public.png', 'Stadt A', 'https://a.example', '0111'),
    (v_club_archived, 'Archived Fixture Club', 'https://cdn.example.test/archived.png', 'Stadt B', 'https://b.example', '0222'),
    (v_club_orphan, 'Orphan Fixture Club', 'https://cdn.example.test/orphan.png', 'Stadt C', 'https://c.example', '0333')
  ON CONFLICT (id) DO UPDATE
    SET name = EXCLUDED.name,
        logo_url = EXCLUDED.logo_url;

  INSERT INTO public.tournaments (id, slug, name, age_group, date, status, archived_at)
  VALUES
    (v_tour_public, 'contract-cpi-public', 'CPI Public', 'U12', DATE '2027-03-01', 'active', NULL),
    (v_tour_archived, 'contract-cpi-archived', 'CPI Archived', 'U12', DATE '2025-03-01', 'completed', now() - interval '30 days')
  ON CONFLICT (id) DO UPDATE
    SET archived_at = EXCLUDED.archived_at,
        status = EXCLUDED.status;

  INSERT INTO public.applications (
    id, tournament_id, club_id, status, club_name, team_name, contact_email
  )
  VALUES
    (v_app_public, v_tour_public, v_club_public, 'accepted', 'WRONG DENORMALIZED', 'Team Public', 'cpi-public@example.test'),
    (v_app_archived, v_tour_archived, v_club_archived, 'accepted', 'Archived App', 'Team Archived', 'cpi-archived@example.test')
  ON CONFLICT (id) DO UPDATE
    SET status = 'accepted',
        club_id = EXCLUDED.club_id,
        club_name = EXCLUDED.club_name;

  SELECT count(*) INTO v_count FROM public.club_public_identity(NULL);
  IF v_count <> 0 THEN
    PERFORM public.test_fail_cpi('NULL input', format('count=%s', v_count));
    RAISE EXCEPTION 'FAIL NULL input';
  END IF;
  PERFORM public.test_pass_cpi('NULL input returns zero rows', '0');

  SELECT count(*) INTO v_count FROM public.club_public_identity(ARRAY[]::uuid[]);
  IF v_count <> 0 THEN
    PERFORM public.test_fail_cpi('empty array', format('count=%s', v_count));
    RAISE EXCEPTION 'FAIL empty array';
  END IF;
  PERFORM public.test_pass_cpi('Empty array returns zero rows', '0');

  SELECT c.name, c.logo_url INTO v_name, v_logo
  FROM public.club_public_identity(ARRAY[v_club_public, v_club_archived, v_club_orphan]) c
  WHERE c.id = v_club_public;

  IF v_name IS DISTINCT FROM 'Public Fixture Club'
    OR v_logo IS DISTINCT FROM 'https://cdn.example.test/public.png'
  THEN
    PERFORM public.test_fail_cpi('canonical public identity', format('name=%s logo=%s', v_name, v_logo));
    RAISE EXCEPTION 'FAIL public identity fields';
  END IF;
  PERFORM public.test_pass_cpi(
    'Returns canonical clubs.name/logo for public-tournament clubs',
    v_name
  );

  SELECT count(*) INTO v_count
  FROM public.club_public_identity(ARRAY[v_club_public, v_club_archived, v_club_orphan]) c
  WHERE c.id IN (v_club_archived, v_club_orphan);

  IF v_count <> 0 THEN
    PERFORM public.test_fail_cpi('non-public clubs blocked', format('leaked=%s', v_count));
    RAISE EXCEPTION 'FAIL non-public club leak';
  END IF;
  PERFORM public.test_pass_cpi(
    'Blocks archived-only and non-participating clubs',
    '0 leaked'
  );

  -- Anonymous role: EXECUTE works; only public club returned; direct clubs SELECT blocked.
  BEGIN
    EXECUTE 'SET LOCAL ROLE anon';
    SELECT count(*) INTO v_count
    FROM public.club_public_identity(ARRAY[v_club_public, v_club_archived, v_club_orphan]);
    IF v_count <> 1 THEN
      EXECUTE 'RESET ROLE';
      PERFORM public.test_fail_cpi('anon rpc rows', format('count=%s', v_count));
      RAISE EXCEPTION 'FAIL anon rpc visibility';
    END IF;

    BEGIN
      SELECT count(*) INTO v_count
      FROM public.clubs
      WHERE id IN (v_club_public, v_club_archived, v_club_orphan);
    EXCEPTION
      WHEN insufficient_privilege THEN
        v_count := -1; -- table privilege denied (stronger than RLS empty set)
    END;
    EXECUTE 'RESET ROLE';

    IF v_count <> 0 AND v_count <> -1 THEN
      PERFORM public.test_fail_cpi('anon direct clubs select', format('count=%s', v_count));
      RAISE EXCEPTION 'FAIL anon clubs RLS';
    END IF;
    PERFORM public.test_pass_cpi(
      'Anonymous RPC ok; direct clubs SELECT blocked',
      format('rpc=1 clubs=%s', v_count)
    );
  EXCEPTION
    WHEN OTHERS THEN
      EXECUTE 'RESET ROLE';
      PERFORM public.test_fail_cpi('anon role checks', SQLERRM);
      RAISE;
  END;

  -- Authenticated without tournaments.view: archived clubs stay gated out.
  -- (Avoid fixture users that hold tournaments.view — they may see archived rows.)
  BEGIN
    EXECUTE 'SET LOCAL ROLE authenticated';
    PERFORM set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000099', true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
    SELECT count(*) INTO v_count
    FROM public.club_public_identity(ARRAY[v_club_public, v_club_archived, v_club_orphan]);
    EXECUTE 'RESET ROLE';
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM set_config('request.jwt.claim.role', '', true);

    IF v_count <> 1 THEN
      PERFORM public.test_fail_cpi('authenticated unauthorized rpc', format('count=%s', v_count));
      RAISE EXCEPTION 'FAIL authenticated rpc visibility';
    END IF;
    PERFORM public.test_pass_cpi(
      'Authenticated non-member RPC returns only public-tournament club',
      '1'
    );
  EXCEPTION
    WHEN OTHERS THEN
      EXECUTE 'RESET ROLE';
      PERFORM set_config('request.jwt.claim.sub', '', true);
      PERFORM set_config('request.jwt.claim.role', '', true);
      PERFORM public.test_fail_cpi('authenticated role checks', SQLERRM);
      RAISE;
  END;

  -- Cleanup fixtures (keep suite results).
  DELETE FROM public.applications WHERE id IN (v_app_public, v_app_archived);
  DELETE FROM public.tournaments WHERE id IN (v_tour_public, v_tour_archived);
  DELETE FROM public.clubs WHERE id IN (v_club_public, v_club_archived, v_club_orphan);
END
$$;
