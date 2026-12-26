-- Release 7.1.2 P0 — atomic Module F / Module E writes.
-- PREPARED FOR LOCAL / CI ONLY. Do NOT apply to Production without separate Owner Freigabe.
-- Shared Preview/Production DB: applying this changes Production schema.
--
-- helper_finish_match / finish_live_match_result signatures stay unchanged.
-- Existing helper links remain valid.

CREATE OR REPLACE FUNCTION public.assert_release_7_1_2_ops_write_auth(p_kind text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text := COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '');
BEGIN
  -- Disposable isolated tests connect as the cluster superuser without a JWT.
  -- SET ROLE authenticated/anon must not inherit this bypass (session_user stays superuser).
  IF auth.uid() IS NULL
    AND v_role = ''
    AND COALESCE(current_setting('role', true), 'none') IN ('none', '')
    AND COALESCE(current_setting('app.disposable_competition_test', true), '') = 'on'
  THEN
    RETURN;
  END IF;

  IF v_role = 'service_role' THEN
    RETURN;
  END IF;

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  IF p_kind = 'emergency' THEN
    IF NOT public.has_rbac_permission('schedule.manage') THEN
      RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
    END IF;
    RETURN;
  END IF;

  IF NOT (
    public.has_rbac_permission('results.manage')
    OR public.has_rbac_permission('schedule.manage')
  ) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_knockout_control_writes(
  p_tournament_id uuid,
  p_writes jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item jsonb;
  v_match public.tournament_matches%ROWTYPE;
  v_id uuid;
  v_expected integer;
  v_updated integer := 0;
  v_home_app uuid;
  v_home_ext uuid;
  v_away_app uuid;
  v_away_ext uuid;
BEGIN
  PERFORM public.assert_release_7_1_2_ops_write_auth('knockout');
  PERFORM public.assert_tournament_editable_for_control(p_tournament_id);

  IF p_writes IS NULL OR jsonb_typeof(p_writes) <> 'array' THEN
    RAISE EXCEPTION 'Invalid knockout writes' USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(p_writes) = 0 THEN
    RETURN jsonb_build_object('ok', true, 'updated', 0, 'idempotent', true);
  END IF;

  PERFORM 1
  FROM public.tournament_matches
  WHERE tournament_id = p_tournament_id
  FOR UPDATE;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_writes)
  LOOP
    v_id := (v_item ->> 'id')::uuid;
    v_expected := (v_item ->> 'expected_row_version')::integer;
    IF v_id IS NULL OR v_expected IS NULL OR v_expected < 1 THEN
      RAISE EXCEPTION 'Invalid knockout write' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_match
    FROM public.tournament_matches
    WHERE id = v_id
      AND tournament_id = p_tournament_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Match not found' USING ERRCODE = 'P0002';
    END IF;

    IF v_match.phase IS DISTINCT FROM 'knockout' THEN
      RAISE EXCEPTION 'Knockout writes require knockout matches' USING ERRCODE = '22023';
    END IF;

    IF v_match.status IN ('live', 'completed', 'cancelled') OR v_match.paused_at IS NOT NULL THEN
      RAISE EXCEPTION 'Frozen match cannot receive knockout writes' USING ERRCODE = '22023';
    END IF;

    v_home_app := NULLIF(v_item ->> 'home_application_id', '')::uuid;
    v_home_ext := NULLIF(v_item ->> 'home_external_team_id', '')::uuid;
    v_away_app := NULLIF(v_item ->> 'away_application_id', '')::uuid;
    v_away_ext := NULLIF(v_item ->> 'away_external_team_id', '')::uuid;

    IF v_match.home_application_id IS NOT DISTINCT FROM v_home_app
      AND v_match.home_external_team_id IS NOT DISTINCT FROM v_home_ext
      AND v_match.away_application_id IS NOT DISTINCT FROM v_away_app
      AND v_match.away_external_team_id IS NOT DISTINCT FROM v_away_ext
    THEN
      CONTINUE;
    END IF;

    IF v_match.row_version IS DISTINCT FROM v_expected THEN
      RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
    END IF;

    UPDATE public.tournament_matches
    SET
      home_application_id = v_home_app,
      home_external_team_id = v_home_ext,
      away_application_id = v_away_app,
      away_external_team_id = v_away_ext,
      row_version = row_version + 1,
      updated_at = now()
    WHERE id = v_match.id
      AND tournament_id = p_tournament_id
      AND row_version = v_expected;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
    END IF;
    v_updated := v_updated + 1;
  END LOOP;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, actor_user_id, action, entity_type, entity_id, payload
  ) VALUES (
    p_tournament_id,
    CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'admin' END,
    auth.uid(),
    'apply_knockout_control_writes',
    'tournament',
    p_tournament_id,
    jsonb_build_object('updated', v_updated, 'requested', jsonb_array_length(p_writes))
  );

  RETURN jsonb_build_object('ok', true, 'updated', v_updated, 'idempotent', v_updated = 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_emergency_schedule_patches(
  p_tournament_id uuid,
  p_patches jsonb,
  p_membership jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item jsonb;
  v_match public.tournament_matches%ROWTYPE;
  v_id uuid;
  v_expected integer;
  v_updated integer := 0;
  v_member public.tournament_group_members%ROWTYPE;
BEGIN
  PERFORM public.assert_release_7_1_2_ops_write_auth('emergency');
  PERFORM public.assert_tournament_editable_for_control(p_tournament_id);

  IF p_patches IS NULL OR jsonb_typeof(p_patches) <> 'array' OR jsonb_array_length(p_patches) = 0 THEN
    RAISE EXCEPTION 'Invalid emergency patches' USING ERRCODE = '22023';
  END IF;

  PERFORM 1
  FROM public.tournament_matches
  WHERE tournament_id = p_tournament_id
  FOR UPDATE;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_patches)
  LOOP
    v_id := (v_item ->> 'match_id')::uuid;
    v_expected := (v_item ->> 'expected_row_version')::integer;
    IF v_id IS NULL OR v_expected IS NULL OR v_expected < 1 THEN
      RAISE EXCEPTION 'Invalid emergency patch' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_match
    FROM public.tournament_matches
    WHERE id = v_id
      AND tournament_id = p_tournament_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Match not found' USING ERRCODE = 'P0002';
    END IF;

    IF v_match.status IN ('live', 'completed', 'cancelled')
      OR v_match.paused_at IS NOT NULL
      OR COALESCE(v_match.manual_override, false)
    THEN
      RAISE EXCEPTION 'Frozen match cannot be changed' USING ERRCODE = '22023';
    END IF;

    IF v_match.row_version IS DISTINCT FROM v_expected THEN
      RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
    END IF;

    UPDATE public.tournament_matches
    SET
      field_id = CASE WHEN v_item ? 'field_id' THEN NULLIF(v_item ->> 'field_id', '')::uuid ELSE field_id END,
      scheduled_at = CASE WHEN v_item ? 'scheduled_at' THEN NULLIF(v_item ->> 'scheduled_at', '')::timestamptz ELSE scheduled_at END,
      home_application_id = CASE WHEN v_item ? 'home_application_id' THEN NULLIF(v_item ->> 'home_application_id', '')::uuid ELSE home_application_id END,
      away_application_id = CASE WHEN v_item ? 'away_application_id' THEN NULLIF(v_item ->> 'away_application_id', '')::uuid ELSE away_application_id END,
      home_external_team_id = CASE WHEN v_item ? 'home_external_team_id' THEN NULLIF(v_item ->> 'home_external_team_id', '')::uuid ELSE home_external_team_id END,
      away_external_team_id = CASE WHEN v_item ? 'away_external_team_id' THEN NULLIF(v_item ->> 'away_external_team_id', '')::uuid ELSE away_external_team_id END,
      row_version = row_version + 1,
      updated_at = now()
    WHERE id = v_match.id
      AND tournament_id = p_tournament_id
      AND row_version = v_expected;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
    END IF;
    v_updated := v_updated + 1;
  END LOOP;

  IF p_membership IS NOT NULL AND jsonb_typeof(p_membership) = 'object' THEN
    SELECT m.* INTO v_member
    FROM public.tournament_group_members m
    JOIN public.tournament_groups g ON g.id = m.group_id
    WHERE m.id = (p_membership ->> 'member_id')::uuid
      AND g.tournament_id = p_tournament_id
    FOR UPDATE OF m;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Group membership not found' USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.tournament_group_members
    SET
      application_id = NULLIF(p_membership ->> 'application_id', '')::uuid,
      external_team_id = NULLIF(p_membership ->> 'external_team_id', '')::uuid
    WHERE id = v_member.id;
  END IF;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, actor_user_id, action, entity_type, entity_id, payload
  ) VALUES (
    p_tournament_id,
    CASE WHEN auth.uid() IS NULL THEN 'system' ELSE 'admin' END,
    auth.uid(),
    'apply_emergency_schedule_patches',
    'tournament',
    p_tournament_id,
    jsonb_build_object('updated', v_updated, 'membership', p_membership IS NOT NULL)
  );

  RETURN jsonb_build_object('ok', true, 'updated', v_updated);
END;
$$;

REVOKE ALL ON FUNCTION public.assert_release_7_1_2_ops_write_auth(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_knockout_control_writes(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_emergency_schedule_patches(uuid, jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_knockout_control_writes(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_knockout_control_writes(uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_emergency_schedule_patches(uuid, jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_emergency_schedule_patches(uuid, jsonb, jsonb) TO service_role;
