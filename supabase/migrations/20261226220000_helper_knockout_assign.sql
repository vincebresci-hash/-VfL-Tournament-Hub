-- Release 7.1.2 Candidate B — helper manual knockout assignment.
-- PREPARED FOR LOCAL / CI ONLY. Do NOT apply to Production without separate Owner Freigabe.
-- Shared Preview/Production DB: applying this changes Production schema.
--
-- Helpers may assign confirmed tournament participants onto empty or unplayed
-- knockout slots of a granted field. Times, fields, duration and scores stay
-- unchanged. Existing helper_finish_match / multi-field sessions stay valid.

CREATE OR REPLACE FUNCTION public.helper_assign_knockout_participants(
  p_session_hash text,
  p_match_id uuid,
  p_expected_row_version integer,
  p_home_application_id uuid,
  p_home_external_team_id uuid,
  p_away_application_id uuid,
  p_away_external_team_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ctx jsonb;
  v_match public.tournament_matches%ROWTYPE;
  v_home_ok boolean := false;
  v_away_ok boolean := false;
BEGIN
  v_ctx := public.resolve_helper_session(p_session_hash);

  IF p_expected_row_version IS NULL OR p_expected_row_version < 1 THEN
    RAISE EXCEPTION 'Invalid row version' USING ERRCODE = '22023';
  END IF;

  IF (p_home_application_id IS NOT NULL AND p_home_external_team_id IS NOT NULL)
    OR (p_away_application_id IS NOT NULL AND p_away_external_team_id IS NOT NULL)
  THEN
    RAISE EXCEPTION 'Invalid participant identity' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_match
  FROM public.tournament_matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_match.tournament_id::text IS DISTINCT FROM (v_ctx->>'tournament_id')
    OR NOT public.helper_ctx_allows_field(v_ctx, v_match.field_id)
  THEN
    RAISE EXCEPTION 'Field scope violation' USING ERRCODE = '42501';
  END IF;

  IF v_match.phase IS DISTINCT FROM 'knockout' THEN
    RAISE EXCEPTION 'Knockout assignment requires a knockout match' USING ERRCODE = '22023';
  END IF;

  IF v_match.status IS DISTINCT FROM 'scheduled'
    OR v_match.paused_at IS NOT NULL
    OR v_match.home_score IS NOT NULL
    OR v_match.away_score IS NOT NULL
  THEN
    RAISE EXCEPTION 'Knockout assignment requires an unplayed match' USING ERRCODE = '22023';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_match.tournament_id);

  IF p_home_application_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.applications
      WHERE id = p_home_application_id
        AND tournament_id = v_match.tournament_id
        AND status = 'accepted'::public.application_status
    ) INTO v_home_ok;
  ELSIF p_home_external_team_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.tournament_external_teams
      WHERE id = p_home_external_team_id
        AND tournament_id = v_match.tournament_id
    ) INTO v_home_ok;
  ELSE
    v_home_ok := true;
  END IF;

  IF p_away_application_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.applications
      WHERE id = p_away_application_id
        AND tournament_id = v_match.tournament_id
        AND status = 'accepted'::public.application_status
    ) INTO v_away_ok;
  ELSIF p_away_external_team_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.tournament_external_teams
      WHERE id = p_away_external_team_id
        AND tournament_id = v_match.tournament_id
    ) INTO v_away_ok;
  ELSE
    v_away_ok := true;
  END IF;

  IF NOT v_home_ok OR NOT v_away_ok THEN
    RAISE EXCEPTION 'Participant is not in this tournament' USING ERRCODE = '22023';
  END IF;

  IF (
    p_home_application_id IS NOT NULL AND p_home_application_id IS NOT DISTINCT FROM p_away_application_id
  ) OR (
    p_home_external_team_id IS NOT NULL AND p_home_external_team_id IS NOT DISTINCT FROM p_away_external_team_id
  ) THEN
    RAISE EXCEPTION 'A team cannot play against itself' USING ERRCODE = '22023';
  END IF;

  IF v_match.home_application_id IS NOT DISTINCT FROM p_home_application_id
    AND v_match.home_external_team_id IS NOT DISTINCT FROM p_home_external_team_id
    AND v_match.away_application_id IS NOT DISTINCT FROM p_away_application_id
    AND v_match.away_external_team_id IS NOT DISTINCT FROM p_away_external_team_id
  THEN
    RETURN jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'match_id', v_match.id,
      'row_version', v_match.row_version
    );
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  UPDATE public.tournament_matches
  SET
    home_application_id = p_home_application_id,
    home_external_team_id = p_home_external_team_id,
    away_application_id = p_away_application_id,
    away_external_team_id = p_away_external_team_id,
    row_version = row_version + 1,
    updated_at = now()
  WHERE id = v_match.id
    AND tournament_id = v_match.tournament_id
    AND row_version = p_expected_row_version
    AND field_id IS NOT DISTINCT FROM v_match.field_id
    AND scheduled_at IS NOT DISTINCT FROM v_match.scheduled_at;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, helper_token_id, action, entity_type, entity_id, payload
  ) VALUES (
    v_match.tournament_id,
    'helper',
    (v_ctx->>'token_id')::uuid,
    'helper_assign_knockout_participants',
    'match',
    v_match.id,
    jsonb_build_object(
      'home_application_id', p_home_application_id,
      'home_external_team_id', p_home_external_team_id,
      'away_application_id', p_away_application_id,
      'away_external_team_id', p_away_external_team_id
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'match_id', v_match.id,
    'row_version', p_expected_row_version + 1
  );
END;
$$;

REVOKE ALL ON FUNCTION public.helper_assign_knockout_participants(text, uuid, integer, uuid, uuid, uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.helper_assign_knockout_participants(text, uuid, integer, uuid, uuid, uuid, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.helper_assign_knockout_participants(text, uuid, integer, uuid, uuid, uuid, uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.helper_assign_knockout_participants(text, uuid, integer, uuid, uuid, uuid, uuid) TO service_role;

COMMENT ON FUNCTION public.helper_assign_knockout_participants(text, uuid, integer, uuid, uuid, uuid, uuid) IS
  'R7.1.2 Candidate B: helper session assigns confirmed KO participants on a granted field. Times and fields stay unchanged.';
