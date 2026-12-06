-- Release 7.1 — Admin live match control + one-active-per-field (atomic).
-- Additive; reuses the same tournament_matches status/live columns as helper RPCs.
-- Local/CI only until Owner Freigabe. No parallel status system.

-- Shared guard: at most one live (incl. paused) match per field.
CREATE OR REPLACE FUNCTION public.assert_field_has_no_other_live_match(
  p_tournament_id uuid,
  p_field_id uuid,
  p_except_match_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_other uuid;
BEGIN
  IF p_field_id IS NULL THEN
    RAISE EXCEPTION 'Match has no field assigned' USING ERRCODE = '22023';
  END IF;

  SELECT id INTO v_other
  FROM public.tournament_matches
  WHERE tournament_id = p_tournament_id
    AND field_id = p_field_id
    AND status = 'live'
    AND id IS DISTINCT FROM p_except_match_id
  LIMIT 1
  FOR UPDATE;

  IF v_other IS NOT NULL THEN
    RAISE EXCEPTION 'Field already has an active match'
      USING ERRCODE = '22023';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.assert_field_has_no_other_live_match(uuid, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assert_field_has_no_other_live_match(uuid, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assert_field_has_no_other_live_match(uuid, uuid, uuid) TO service_role;

-- Patch helper_start_match: enforce one active (incl. paused) per field.
CREATE OR REPLACE FUNCTION public.helper_start_match(
  p_session_hash text,
  p_match_id uuid,
  p_expected_row_version integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ctx jsonb;
  v_match public.tournament_matches%ROWTYPE;
BEGIN
  v_ctx := public.resolve_helper_session(p_session_hash);

  SELECT * INTO v_match
  FROM public.tournament_matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_match.tournament_id::text IS DISTINCT FROM (v_ctx->>'tournament_id')
    OR v_match.field_id::text IS DISTINCT FROM (v_ctx->>'field_id')
  THEN
    RAISE EXCEPTION 'Field scope violation' USING ERRCODE = '42501';
  END IF;

  IF v_match.status <> 'scheduled' THEN
    RAISE EXCEPTION 'Match cannot be started from status %', v_match.status
      USING ERRCODE = '22023';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_match.tournament_id);
  PERFORM public.assert_field_has_no_other_live_match(
    v_match.tournament_id,
    v_match.field_id,
    v_match.id
  );

  UPDATE public.tournament_matches
  SET
    status = 'live',
    actual_started_at = COALESCE(actual_started_at, now()),
    paused_at = NULL,
    live_home_score = COALESCE(live_home_score, 0),
    live_away_score = COALESCE(live_away_score, 0),
    row_version = row_version + 1,
    updated_at = now()
  WHERE id = v_match.id
    AND row_version = p_expected_row_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'match_id', v_match.id,
    'status', 'live',
    'row_version', p_expected_row_version + 1
  );
END;
$$;

-- Admin start (results.manage OR schedule.manage) — same status truth as helper.
CREATE OR REPLACE FUNCTION public.admin_start_match(
  p_match_id uuid,
  p_expected_row_version integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.tournament_matches%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_rbac_permission('results.manage')
    OR public.has_rbac_permission('schedule.manage')
  ) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  IF p_expected_row_version IS NULL OR p_expected_row_version < 1 THEN
    RAISE EXCEPTION 'Invalid row_version' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_match
  FROM public.tournament_matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_match.status <> 'scheduled' THEN
    RAISE EXCEPTION 'Match cannot be started from status %', v_match.status
      USING ERRCODE = '22023';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_match.tournament_id);
  PERFORM public.assert_field_has_no_other_live_match(
    v_match.tournament_id,
    v_match.field_id,
    v_match.id
  );

  UPDATE public.tournament_matches
  SET
    status = 'live',
    actual_started_at = COALESCE(actual_started_at, now()),
    paused_at = NULL,
    live_home_score = COALESCE(live_home_score, 0),
    live_away_score = COALESCE(live_away_score, 0),
    row_version = row_version + 1,
    updated_at = now()
  WHERE id = v_match.id
    AND row_version = p_expected_row_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, actor_user_id, action, entity_type, entity_id, payload
  ) VALUES (
    v_match.tournament_id, 'admin', auth.uid(), 'admin_start_match', 'match', v_match.id,
    jsonb_build_object('field_id', v_match.field_id)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'match_id', v_match.id,
    'status', 'live',
    'row_version', p_expected_row_version + 1
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_pause_resume_match(
  p_match_id uuid,
  p_expected_row_version integer,
  p_pause boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.tournament_matches%ROWTYPE;
  v_extra integer := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_rbac_permission('results.manage')
    OR public.has_rbac_permission('schedule.manage')
  ) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  IF p_expected_row_version IS NULL OR p_expected_row_version < 1 THEN
    RAISE EXCEPTION 'Invalid row_version' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_match
  FROM public.tournament_matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_match.status <> 'live' THEN
    RAISE EXCEPTION 'Match is not live' USING ERRCODE = '22023';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_match.tournament_id);

  IF p_pause THEN
    IF v_match.paused_at IS NOT NULL THEN
      RETURN jsonb_build_object(
        'ok', true,
        'match_id', v_match.id,
        'status', 'live',
        'paused', true,
        'row_version', v_match.row_version
      );
    END IF;

    UPDATE public.tournament_matches
    SET
      paused_at = now(),
      row_version = row_version + 1,
      updated_at = now()
    WHERE id = v_match.id
      AND row_version = p_expected_row_version;
  ELSE
    IF v_match.paused_at IS NOT NULL THEN
      v_extra := GREATEST(
        0,
        FLOOR(EXTRACT(EPOCH FROM (now() - v_match.paused_at)))::integer
      );
    END IF;

    UPDATE public.tournament_matches
    SET
      pause_total_seconds = pause_total_seconds + v_extra,
      paused_at = NULL,
      row_version = row_version + 1,
      updated_at = now()
    WHERE id = v_match.id
      AND row_version = p_expected_row_version;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'match_id', v_match.id,
    'status', 'live',
    'paused', p_pause,
    'row_version', p_expected_row_version + 1
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_live_score(
  p_match_id uuid,
  p_expected_row_version integer,
  p_live_home_score integer,
  p_live_away_score integer,
  p_live_home_penalties integer DEFAULT NULL,
  p_live_away_penalties integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.tournament_matches%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_rbac_permission('results.manage')
    OR public.has_rbac_permission('schedule.manage')
  ) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  IF p_expected_row_version IS NULL OR p_expected_row_version < 1 THEN
    RAISE EXCEPTION 'Invalid row_version' USING ERRCODE = '22023';
  END IF;

  IF p_live_home_score IS NULL OR p_live_home_score < 0
    OR p_live_away_score IS NULL OR p_live_away_score < 0
  THEN
    RAISE EXCEPTION 'Invalid live score' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_match
  FROM public.tournament_matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_match.status <> 'live' THEN
    RAISE EXCEPTION 'Match is not live' USING ERRCODE = '22023';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_match.tournament_id);

  UPDATE public.tournament_matches
  SET
    live_home_score = p_live_home_score,
    live_away_score = p_live_away_score,
    live_home_penalties = p_live_home_penalties,
    live_away_penalties = p_live_away_penalties,
    row_version = row_version + 1,
    updated_at = now()
  WHERE id = v_match.id
    AND row_version = p_expected_row_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'match_id', v_match.id,
    'status', 'live',
    'live_home_score', p_live_home_score,
    'live_away_score', p_live_away_score,
    'row_version', p_expected_row_version + 1
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_start_match(uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_pause_resume_match(uuid, integer, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_live_score(uuid, integer, integer, integer, integer, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_start_match(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_pause_resume_match(uuid, integer, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_live_score(uuid, integer, integer, integer, integer, integer) TO authenticated;

COMMENT ON FUNCTION public.admin_start_match(uuid, integer) IS
  'R7.1 admin live start; one active match per field; same status truth as helper_start_match.';
COMMENT ON FUNCTION public.assert_field_has_no_other_live_match(uuid, uuid, uuid) IS
  'R7.1 atomic guard: max one live/paused match per field for Admin+Helper concurrency.';
