-- Release 7.1.1 Hotfix — helper live/paused match reset to unplayed.
-- Reuses the same clear-fields contract as public.reset_match_result_to_unplayed
-- (Release 7.1G), but:
--   * authorization = valid helper session (service_role EXECUTE only)
--   * only live (incl. paused) matches on the session field
--   * never resets completed matches
--   * never clears KO participants / pairings / schedule
-- Local/CI apply only; production requires Freigabe.

CREATE OR REPLACE FUNCTION public.helper_reset_live_match_to_unplayed(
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
  v_next_version integer;
BEGIN
  v_ctx := public.resolve_helper_session(p_session_hash);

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

  IF v_match.tournament_id::text IS DISTINCT FROM (v_ctx->>'tournament_id')
    OR v_match.field_id::text IS DISTINCT FROM (v_ctx->>'field_id')
  THEN
    RAISE EXCEPTION 'Field scope violation' USING ERRCODE = '42501';
  END IF;

  -- Helpers may only undo an in-progress match (running or paused). Completed
  -- results stay admin-only via reset_match_result_to_unplayed.
  IF v_match.status IS DISTINCT FROM 'live' THEN
    RAISE EXCEPTION 'Match cannot be reset from status %', v_match.status
      USING ERRCODE = '22023';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_match.tournament_id);

  v_next_version := v_match.row_version + 1;

  UPDATE public.tournament_matches
  SET
    home_score = NULL,
    away_score = NULL,
    home_penalties = NULL,
    away_penalties = NULL,
    decided_by = 'regular',
    live_home_score = NULL,
    live_away_score = NULL,
    live_home_penalties = NULL,
    live_away_penalties = NULL,
    actual_started_at = NULL,
    actual_ended_at = NULL,
    paused_at = NULL,
    pause_total_seconds = 0,
    status = 'scheduled',
    manual_override = true,
    row_version = v_next_version,
    updated_at = now()
  WHERE id = v_match.id
    AND row_version = p_expected_row_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  INSERT INTO public.tournament_control_audit (
    tournament_id,
    actor_type,
    helper_token_id,
    action,
    entity_type,
    entity_id,
    payload
  ) VALUES (
    v_match.tournament_id,
    'helper',
    (v_ctx->>'token_id')::uuid,
    'helper.reset.live_match',
    'tournament_match',
    v_match.id,
    jsonb_build_object(
      'from_status', v_match.status,
      'was_paused', v_match.paused_at IS NOT NULL,
      'field_id', v_match.field_id,
      'row_version', v_next_version
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'match_id', v_match.id,
    'status', 'scheduled',
    'row_version', v_next_version
  );
END;
$$;

REVOKE ALL ON FUNCTION public.helper_reset_live_match_to_unplayed(text, uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.helper_reset_live_match_to_unplayed(text, uuid, integer) FROM anon;
REVOKE ALL ON FUNCTION public.helper_reset_live_match_to_unplayed(text, uuid, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.helper_reset_live_match_to_unplayed(text, uuid, integer) TO service_role;

COMMENT ON FUNCTION public.helper_reset_live_match_to_unplayed(text, uuid, integer) IS
  'R7.1.1 Hotfix: helper session-scoped reset of live/paused match to unplayed; same clear fields as 7.1G admin reset; never completed; never clears KO participants.';
