-- Release 7.0 — disposable PostgreSQL contract checks for the sponsor assignment
-- RPC public.set_tournament_sponsor_assignments(uuid, jsonb) and the supporting
-- schema (tournament_partners role/order/visibility, one-main index, publish gate).
--
-- Runs only against the disposable localhost cluster. The RBAC/user fixtures
-- (manager 1111…, TEST_NEITHER 4444…) and public.test_new_tournament are created
-- by the earlier save_competition_configuration.sql suite in the same session.
--
-- The RPC creates a TEMP TABLE … ON COMMIT DROP, so at most ONE successful RPC
-- call is made per DO block (transaction); expected-error calls raise before the
-- temp table is created and are caught by the wrapper.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF current_setting('app.disposable_competition_test', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Refusing sponsor assignment tests without the disposable marker.';
  END IF;
  IF inet_server_addr() <> '127.0.0.1'::inet THEN
    RAISE EXCEPTION 'Refusing non-localhost server %', inet_server_addr();
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.test_pass_sponsor(p_name text, p_detail text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('sponsor-assignments', p_name, true, p_detail);
END;
$$;

-- Call the RPC as a given user; never throws — returns {ok,data} or {ok:false,error}.
CREATE OR REPLACE FUNCTION public.test_set_sponsors(
  p_user uuid, p_tournament uuid, p_assignments jsonb
) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v_result jsonb;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', COALESCE(p_user::text, ''), true);
  BEGIN
    v_result := jsonb_build_object(
      'ok', true,
      'data', public.set_tournament_sponsor_assignments(p_tournament, p_assignments)
    );
  EXCEPTION WHEN OTHERS THEN
    v_result := jsonb_build_object('ok', false, 'error', SQLERRM);
  END;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  RETURN v_result;
END;
$$;

-- Fixed partner fixtures (3 active + 1 inactive). Persist across blocks.
INSERT INTO public.partners (id, name, logo_url, website_url, is_active, sort_order)
VALUES
  ('0a000000-0000-4000-8000-000000000001', 'Sponsor Alpha',  NULL, 'https://alpha.example.test',  true,  0),
  ('0b000000-0000-4000-8000-000000000002', 'Sponsor Beta',   NULL, 'https://beta.example.test',   true,  1),
  ('0c000000-0000-4000-8000-000000000003', 'Sponsor Gamma',  NULL, 'https://gamma.example.test',  true,  2),
  ('0d000000-0000-4000-8000-000000000004', 'Sponsor Delta',  NULL, 'https://delta.example.test',  false, 3)
ON CONFLICT (id) DO NOTHING;

-- 1) Grants: the extended RPC is authenticated-only; the legacy UUID[] RPC (6.2.1
--    backward compatibility) is still present and equally locked down.
DO $$
DECLARE
  v_fn text := 'public.set_tournament_sponsor_assignments(uuid,jsonb)';
  v_legacy text := 'public.set_tournament_partner_assignments(uuid,uuid[])';
BEGIN
  IF to_regprocedure(v_fn) IS NULL THEN RAISE EXCEPTION 'FAIL sponsor RPC missing'; END IF;
  IF NOT has_function_privilege('authenticated', v_fn, 'EXECUTE')
    OR has_function_privilege('anon', v_fn, 'EXECUTE')
    OR has_function_privilege('service_role', v_fn, 'EXECUTE')
    OR has_function_privilege('public', v_fn, 'EXECUTE')
  THEN RAISE EXCEPTION 'FAIL sponsor RPC grants (extended)'; END IF;
  -- SECURITY DEFINER + FOR UPDATE row lock are present (serializes concurrent edits).
  IF position('SECURITY DEFINER' IN pg_get_functiondef(v_fn::regprocedure)) = 0
    OR position('FOR UPDATE' IN pg_get_functiondef(v_fn::regprocedure)) = 0
  THEN RAISE EXCEPTION 'FAIL sponsor RPC missing SECURITY DEFINER or FOR UPDATE lock'; END IF;
  IF to_regprocedure(v_legacy) IS NOT NULL THEN
    IF NOT has_function_privilege('authenticated', v_legacy, 'EXECUTE')
      OR has_function_privilege('anon', v_legacy, 'EXECUTE')
    THEN RAISE EXCEPTION 'FAIL legacy sponsor RPC grants'; END IF;
    PERFORM public.test_pass_sponsor('Sponsor RPC grants (R7)', 'extended authenticated-only, SECURITY DEFINER + FOR UPDATE; legacy UUID[] RPC present and authenticated-only');
  ELSE
    PERFORM public.test_pass_sponsor('Sponsor RPC grants (R7)', 'extended authenticated-only, SECURITY DEFINER + FOR UPDATE; no legacy RPC');
  END IF;
END $$;

-- 2) Schema hardening: role/sort_order/visibility columns + constraints, one-main
--    partial unique index, partners.description, publish gate + its partial index.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='tournament_partners' AND column_name='role' AND column_default LIKE '%partner%') THEN
    RAISE EXCEPTION 'FAIL tournament_partners.role default';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='tournament_partners' AND column_name='sort_order') THEN
    RAISE EXCEPTION 'FAIL tournament_partners.sort_order missing';
  END IF;
  PERFORM 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='tournament_partners' AND column_name IN ('show_live','show_public','show_pdf','show_poster');
  IF (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='tournament_partners' AND column_name IN ('show_live','show_public','show_pdf','show_poster')) <> 4 THEN
    RAISE EXCEPTION 'FAIL tournament_partners visibility columns';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='tournament_partners_role_check' AND conrelid='public.tournament_partners'::regclass)
    OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='tournament_partners_sort_order_check' AND conrelid='public.tournament_partners'::regclass)
  THEN RAISE EXCEPTION 'FAIL tournament_partners CHECK constraints'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='tournament_partners_one_main_sponsor_idx') THEN
    RAISE EXCEPTION 'FAIL one-main partial unique index missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='partners' AND column_name='description') THEN
    RAISE EXCEPTION 'FAIL partners.description missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='tournaments' AND column_name='live_published_at') THEN
    RAISE EXCEPTION 'FAIL tournaments.live_published_at (publish gate) missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND indexname='tournaments_live_published_idx') THEN
    RAISE EXCEPTION 'FAIL publish gate index missing';
  END IF;
  PERFORM public.test_pass_sponsor('Sponsor schema hardening (R7)', 'role/sort_order/show_* columns + CHECKs, one-main index, partners.description, live_published_at publish gate + index');
END $$;

-- 3a) Authenticated user WITHOUT tournaments.manage (TEST_NEITHER) is rejected.
DO $$
DECLARE
  v_id uuid := public.test_new_tournament('contract-sponsor-rbac-neither');
  v_res jsonb;
BEGIN
  v_res := public.test_set_sponsors('44444444-4444-4444-8444-444444444444', v_id,
    jsonb_build_array(jsonb_build_object('partner_id','0a000000-0000-4000-8000-000000000001','role','partner')));
  IF (v_res->>'ok')::boolean OR v_res->>'error' NOT LIKE '%Nicht autorisiert%' THEN
    RAISE EXCEPTION 'FAIL RBAC: non-manager not rejected: %', v_res;
  END IF;
  IF EXISTS (SELECT 1 FROM public.tournament_partners WHERE tournament_id = v_id) THEN
    RAISE EXCEPTION 'FAIL RBAC: non-manager wrote rows';
  END IF;
  PERFORM public.test_pass_sponsor('Sponsor RPC requires tournaments.manage (R7)', 'TEST_NEITHER rejected with Nicht autorisiert, nothing written');
END $$;

-- 3b) Anonymous (no jwt sub) is rejected.
DO $$
DECLARE
  v_id uuid := public.test_new_tournament('contract-sponsor-rbac-anon');
  v_res jsonb;
BEGIN
  v_res := public.test_set_sponsors(NULL, v_id,
    jsonb_build_array(jsonb_build_object('partner_id','0a000000-0000-4000-8000-000000000001','role','partner')));
  IF (v_res->>'ok')::boolean OR v_res->>'error' NOT LIKE '%Nicht autorisiert%' THEN
    RAISE EXCEPTION 'FAIL RBAC: anonymous not rejected: %', v_res;
  END IF;
  PERFORM public.test_pass_sponsor('Sponsor RPC rejects anonymous (R7)', 'no jwt sub rejected with Nicht autorisiert');
END $$;

-- 4) One main sponsor maximum (two mains in one submission → rejected).
DO $$
DECLARE
  v_id uuid := public.test_new_tournament('contract-sponsor-one-main');
  v_res jsonb;
BEGIN
  v_res := public.test_set_sponsors('11111111-1111-4111-8111-111111111111', v_id, jsonb_build_array(
    jsonb_build_object('partner_id','0a000000-0000-4000-8000-000000000001','role','main'),
    jsonb_build_object('partner_id','0b000000-0000-4000-8000-000000000002','role','main')
  ));
  IF (v_res->>'ok')::boolean OR v_res->>'error' NOT LIKE '%nur ein Hauptsponsor%' THEN
    RAISE EXCEPTION 'FAIL two mains not rejected: %', v_res;
  END IF;
  IF EXISTS (SELECT 1 FROM public.tournament_partners WHERE tournament_id = v_id) THEN
    RAISE EXCEPTION 'FAIL two mains wrote rows';
  END IF;
  PERFORM public.test_pass_sponsor('Sponsor RPC enforces one main sponsor (R7)', 'two mains rejected, nothing written');
END $$;

-- 5) Duplicate partner assignment rejected.
DO $$
DECLARE
  v_id uuid := public.test_new_tournament('contract-sponsor-duplicate');
  v_res jsonb;
BEGIN
  v_res := public.test_set_sponsors('11111111-1111-4111-8111-111111111111', v_id, jsonb_build_array(
    jsonb_build_object('partner_id','0a000000-0000-4000-8000-000000000001','role','partner'),
    jsonb_build_object('partner_id','0a000000-0000-4000-8000-000000000001','role','partner')
  ));
  IF (v_res->>'ok')::boolean OR v_res->>'error' NOT LIKE '%Ungültige Sponsor-Zuordnung%' THEN
    RAISE EXCEPTION 'FAIL duplicate partner not rejected: %', v_res;
  END IF;
  PERFORM public.test_pass_sponsor('Sponsor RPC rejects duplicate partner (R7)', 'duplicate partner_id rejected');
END $$;

-- 6) Invalid (nonexistent) partner rejected.
DO $$
DECLARE
  v_id uuid := public.test_new_tournament('contract-sponsor-invalid-partner');
  v_res jsonb;
BEGIN
  v_res := public.test_set_sponsors('11111111-1111-4111-8111-111111111111', v_id, jsonb_build_array(
    jsonb_build_object('partner_id','0f000000-0000-4000-8000-00000000ffff','role','partner')
  ));
  IF (v_res->>'ok')::boolean OR v_res->>'error' NOT LIKE '%Ungültiger Partner%' THEN
    RAISE EXCEPTION 'FAIL invalid partner not rejected: %', v_res;
  END IF;
  PERFORM public.test_pass_sponsor('Sponsor RPC rejects invalid partner (R7)', 'nonexistent partner_id rejected');
END $$;

-- 7) Newly assigning an INACTIVE partner is rejected.
DO $$
DECLARE
  v_id uuid := public.test_new_tournament('contract-sponsor-inactive-new');
  v_res jsonb;
BEGIN
  v_res := public.test_set_sponsors('11111111-1111-4111-8111-111111111111', v_id, jsonb_build_array(
    jsonb_build_object('partner_id','0d000000-0000-4000-8000-000000000004','role','partner')
  ));
  IF (v_res->>'ok')::boolean OR v_res->>'error' NOT LIKE '%Inaktive Partner%' THEN
    RAISE EXCEPTION 'FAIL inactive new-assignment not rejected: %', v_res;
  END IF;
  PERFORM public.test_pass_sponsor('Sponsor RPC rejects new inactive assignment (R7)', 'inactive partner cannot be newly assigned');
END $$;

-- 8) An inactive partner that is ALREADY assigned is preserved (may be re-submitted).
DO $$
DECLARE
  v_id uuid := public.test_new_tournament('contract-sponsor-inactive-keep');
  v_res jsonb;
BEGIN
  -- Seed a pre-existing assignment of the inactive partner directly.
  INSERT INTO public.tournament_partners (tournament_id, partner_id, role, sort_order)
  VALUES (v_id, '0d000000-0000-4000-8000-000000000004', 'partner', 0);
  v_res := public.test_set_sponsors('11111111-1111-4111-8111-111111111111', v_id, jsonb_build_array(
    jsonb_build_object('partner_id','0d000000-0000-4000-8000-000000000004','role','partner','sort_order',0)
  ));
  IF NOT (v_res->>'ok')::boolean THEN RAISE EXCEPTION 'FAIL re-submitting an already-assigned inactive partner: %', v_res; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tournament_partners WHERE tournament_id=v_id AND partner_id='0d000000-0000-4000-8000-000000000004') THEN
    RAISE EXCEPTION 'FAIL already-assigned inactive partner was dropped';
  END IF;
  PERFORM public.test_pass_sponsor('Sponsor RPC preserves already-assigned inactive (R7)', 're-submitting an existing inactive assignment is allowed');
END $$;

-- 9a) Atomic replace-set: first save {Alpha main, Beta partner}.
SELECT set_config('app.sp9', public.test_new_tournament('contract-sponsor-replace')::text, false);
DO $$
DECLARE v_res jsonb;
BEGIN
  v_res := public.test_set_sponsors('11111111-1111-4111-8111-111111111111', current_setting('app.sp9')::uuid, jsonb_build_array(
    jsonb_build_object('partner_id','0a000000-0000-4000-8000-000000000001','role','main','sort_order',0),
    jsonb_build_object('partner_id','0b000000-0000-4000-8000-000000000002','role','partner','sort_order',1)
  ));
  IF NOT (v_res->>'ok')::boolean THEN RAISE EXCEPTION 'FAIL replace step A: %', v_res; END IF;
END $$;

-- 9b) Replace with {Gamma partner}. Alpha+Beta must be gone; only Gamma remains.
DO $$
DECLARE v_res jsonb; v_id uuid := current_setting('app.sp9')::uuid;
BEGIN
  v_res := public.test_set_sponsors('11111111-1111-4111-8111-111111111111', v_id, jsonb_build_array(
    jsonb_build_object('partner_id','0c000000-0000-4000-8000-000000000003','role','partner','sort_order',0)
  ));
  IF NOT (v_res->>'ok')::boolean THEN RAISE EXCEPTION 'FAIL replace step B: %', v_res; END IF;
  IF (SELECT count(*) FROM public.tournament_partners WHERE tournament_id=v_id) <> 1
    OR NOT EXISTS (SELECT 1 FROM public.tournament_partners WHERE tournament_id=v_id AND partner_id='0c000000-0000-4000-8000-000000000003')
    OR EXISTS (SELECT 1 FROM public.tournament_partners WHERE tournament_id=v_id AND partner_id IN ('0a000000-0000-4000-8000-000000000001','0b000000-0000-4000-8000-000000000002'))
  THEN RAISE EXCEPTION 'FAIL atomic replace did not swap the set'; END IF;
  PERFORM public.test_pass_sponsor('Sponsor RPC atomic replace-set (R7)', 'prior assignments removed, submitted set is authoritative');
END $$;

-- 10) Order and output visibility persisted; returned JSON lists the main first.
DO $$
DECLARE v_res jsonb; v_id uuid := public.test_new_tournament('contract-sponsor-order-visibility');
BEGIN
  v_res := public.test_set_sponsors('11111111-1111-4111-8111-111111111111', v_id, jsonb_build_array(
    jsonb_build_object('partner_id','0b000000-0000-4000-8000-000000000002','role','partner','sort_order',2,'show_live',true,'show_public',false,'show_pdf',true,'show_poster',false),
    jsonb_build_object('partner_id','0a000000-0000-4000-8000-000000000001','role','main','sort_order',0,'show_live',true,'show_public',true,'show_pdf',true,'show_poster',true),
    jsonb_build_object('partner_id','0c000000-0000-4000-8000-000000000003','role','partner','sort_order',1,'show_live',false,'show_public',true,'show_pdf',false,'show_poster',true)
  ));
  IF NOT (v_res->>'ok')::boolean THEN RAISE EXCEPTION 'FAIL order/visibility save: %', v_res; END IF;
  -- Beta's exact visibility flags persisted.
  IF NOT EXISTS (
    SELECT 1 FROM public.tournament_partners
    WHERE tournament_id=v_id AND partner_id='0b000000-0000-4000-8000-000000000002'
      AND sort_order=2 AND show_live=true AND show_public=false AND show_pdf=true AND show_poster=false
  ) THEN RAISE EXCEPTION 'FAIL Beta visibility/order not persisted'; END IF;
  -- Returned payload is ordered main-first.
  IF (v_res->'data'->0->>'partnerId') <> '0a000000-0000-4000-8000-000000000001'
    OR (v_res->'data'->0->>'role') <> 'main'
  THEN RAISE EXCEPTION 'FAIL returned payload not ordered main-first: %', v_res->'data'; END IF;
  PERFORM public.test_pass_sponsor('Sponsor RPC persists order and visibility (R7)', 'per-output show_* + sort_order persisted; payload main-first');
END $$;

-- 11) No partial write when a later validation fails (atomic boundary).
SELECT set_config('app.sp11', public.test_new_tournament('contract-sponsor-rollback')::text, false);
DO $$
DECLARE v_res jsonb; v_id uuid := current_setting('app.sp11')::uuid;
BEGIN
  v_res := public.test_set_sponsors('11111111-1111-4111-8111-111111111111', v_id, jsonb_build_array(
    jsonb_build_object('partner_id','0a000000-0000-4000-8000-000000000001','role','main','sort_order',0),
    jsonb_build_object('partner_id','0b000000-0000-4000-8000-000000000002','role','partner','sort_order',1)
  ));
  IF NOT (v_res->>'ok')::boolean THEN RAISE EXCEPTION 'FAIL seed save: %', v_res; END IF;
END $$;
DO $$
DECLARE v_res jsonb; v_id uuid := current_setting('app.sp11')::uuid;
BEGIN
  -- Invalid follow-up (two mains) must fail and leave the prior set untouched.
  v_res := public.test_set_sponsors('11111111-1111-4111-8111-111111111111', v_id, jsonb_build_array(
    jsonb_build_object('partner_id','0a000000-0000-4000-8000-000000000001','role','main'),
    jsonb_build_object('partner_id','0b000000-0000-4000-8000-000000000002','role','main')
  ));
  IF (v_res->>'ok')::boolean THEN RAISE EXCEPTION 'FAIL invalid follow-up unexpectedly succeeded'; END IF;
  IF (SELECT count(*) FROM public.tournament_partners WHERE tournament_id=v_id) <> 2
    OR NOT EXISTS (SELECT 1 FROM public.tournament_partners WHERE tournament_id=v_id AND partner_id='0a000000-0000-4000-8000-000000000001' AND role='main')
    OR NOT EXISTS (SELECT 1 FROM public.tournament_partners WHERE tournament_id=v_id AND partner_id='0b000000-0000-4000-8000-000000000002' AND role='partner')
  THEN RAISE EXCEPTION 'FAIL prior assignment not preserved after failed call'; END IF;
  PERFORM public.test_pass_sponsor('Sponsor RPC no partial write on failure (R7)', 'failed call left the prior assignment intact');
END $$;

-- 12) Backward compatibility with 6.2.1: a row inserted the pre-7.0 way (no new
--     columns) defaults correctly and round-trips through the RPC unchanged.
DO $$
DECLARE v_res jsonb; v_id uuid := public.test_new_tournament('contract-sponsor-backcompat');
BEGIN
  INSERT INTO public.tournament_partners (tournament_id, partner_id)
  VALUES (v_id, '0a000000-0000-4000-8000-000000000001');
  IF NOT EXISTS (
    SELECT 1 FROM public.tournament_partners
    WHERE tournament_id=v_id AND partner_id='0a000000-0000-4000-8000-000000000001'
      AND role='partner' AND sort_order=0 AND show_live=true AND show_public=true AND show_pdf=true AND show_poster=true
  ) THEN RAISE EXCEPTION 'FAIL pre-7.0 insert did not default role/visibility'; END IF;
  -- RPC reads it and re-submits identically.
  v_res := public.test_set_sponsors('11111111-1111-4111-8111-111111111111', v_id, jsonb_build_array(
    jsonb_build_object('partner_id','0a000000-0000-4000-8000-000000000001','role','partner','sort_order',0)
  ));
  IF NOT (v_res->>'ok')::boolean THEN RAISE EXCEPTION 'FAIL backcompat round-trip: %', v_res; END IF;
  PERFORM public.test_pass_sponsor('Sponsor RPC backward compatible with 6.2.1 (R7)', 'pre-7.0 rows default role=partner/all-visible and round-trip');
END $$;
