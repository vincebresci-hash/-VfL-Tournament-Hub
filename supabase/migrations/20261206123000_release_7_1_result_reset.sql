-- Release 7.1G — atomic match / tournament result reset (unplayed, never 0:0).
-- Local/CI apply only; production requires Freigabe.
-- Pairings, schedule times, fields, seeds and bracket links are preserved unless
-- p_clear_knockout_participants explicitly clears KO team slots.

CREATE OR REPLACE FUNCTION public.reset_match_result_to_unplayed(
  p_match_id uuid,
  p_expected_row_version integer,
  p_clear_knockout_participants boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.tournament_matches%ROWTYPE;
  v_tournament_status public.tournament_status;
  v_next_version integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_rbac_permission('results.manage') THEN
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

  SELECT t.status INTO v_tournament_status
  FROM public.tournaments AS t
  WHERE t.id = v_match.tournament_id
  FOR UPDATE;

  IF v_tournament_status = 'completed'::public.tournament_status THEN
    RAISE EXCEPTION
      'Das Turnier ist abgeschlossen. Spielplan und Ergebnisse können erst nach einer Wiedereröffnung geändert werden.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Stale row_version' USING ERRCODE = '40001';
  END IF;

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
    home_application_id = CASE
      WHEN p_clear_knockout_participants AND phase = 'knockout' THEN NULL
      ELSE home_application_id
    END,
    away_application_id = CASE
      WHEN p_clear_knockout_participants AND phase = 'knockout' THEN NULL
      ELSE away_application_id
    END,
    home_external_team_id = CASE
      WHEN p_clear_knockout_participants AND phase = 'knockout' THEN NULL
      ELSE home_external_team_id
    END,
    away_external_team_id = CASE
      WHEN p_clear_knockout_participants AND phase = 'knockout' THEN NULL
      ELSE away_external_team_id
    END,
    row_version = v_next_version
  WHERE id = v_match.id
    AND row_version = p_expected_row_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stale row_version' USING ERRCODE = '40001';
  END IF;

  INSERT INTO public.tournament_control_audit (
    tournament_id,
    actor_type,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    payload
  ) VALUES (
    v_match.tournament_id,
    'admin',
    auth.uid(),
    'result.reset.match',
    'tournament_match',
    v_match.id,
    jsonb_build_object(
      'clear_knockout_participants', COALESCE(p_clear_knockout_participants, false),
      'from_status', v_match.status,
      'row_version', v_next_version
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'match_id', v_match.id,
    'row_version', v_next_version
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reset_match_result_to_unplayed(uuid, integer, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reset_match_result_to_unplayed(uuid, integer, boolean) TO authenticated;

COMMENT ON FUNCTION public.reset_match_result_to_unplayed(uuid, integer, boolean) IS
  'R7.1G: admin-only atomic reset of one match to unplayed (not 0:0); optimistic row_version; optional KO participant clear.';

CREATE OR REPLACE FUNCTION public.reset_tournament_results_to_unplayed(
  p_tournament_id uuid,
  p_confirmed boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tournament_status public.tournament_status;
  v_reset_count integer := 0;
  v_cleared_ko integer := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_rbac_permission('results.manage') THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  IF COALESCE(p_confirmed, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Confirmation required' USING ERRCODE = '22023';
  END IF;

  SELECT t.status INTO v_tournament_status
  FROM public.tournaments AS t
  WHERE t.id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_tournament_status = 'completed'::public.tournament_status THEN
    RAISE EXCEPTION
      'Das Turnier ist abgeschlossen. Spielplan und Ergebnisse können erst nach einer Wiedereröffnung geändert werden.'
      USING ERRCODE = 'check_violation';
  END IF;

  -- Clear play state on every match; never delete rows / never rewrite schedule times or fields.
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
    row_version = row_version + 1
  WHERE tournament_id = p_tournament_id
    AND (
      status IS DISTINCT FROM 'scheduled'
      OR home_score IS NOT NULL
      OR away_score IS NOT NULL
      OR live_home_score IS NOT NULL
      OR live_away_score IS NOT NULL
      OR actual_started_at IS NOT NULL
      OR paused_at IS NOT NULL
      OR home_penalties IS NOT NULL
      OR away_penalties IS NOT NULL
    );

  GET DIAGNOSTICS v_reset_count = ROW_COUNT;

  -- Restore KO placeholders: clear participants, keep seeds / links / times / fields.
  UPDATE public.tournament_matches
  SET
    home_application_id = NULL,
    away_application_id = NULL,
    home_external_team_id = NULL,
    away_external_team_id = NULL,
    row_version = row_version + 1
  WHERE tournament_id = p_tournament_id
    AND phase = 'knockout'
    AND (
      home_application_id IS NOT NULL
      OR away_application_id IS NOT NULL
      OR home_external_team_id IS NOT NULL
      OR away_external_team_id IS NOT NULL
    );

  GET DIAGNOSTICS v_cleared_ko = ROW_COUNT;

  INSERT INTO public.tournament_control_audit (
    tournament_id,
    actor_type,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    payload
  ) VALUES (
    p_tournament_id,
    'admin',
    auth.uid(),
    'result.reset.tournament',
    'tournament',
    p_tournament_id,
    jsonb_build_object(
      'reset_count', v_reset_count,
      'cleared_knockout_slots', v_cleared_ko
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'tournament_id', p_tournament_id,
    'reset_count', v_reset_count,
    'cleared_knockout_slots', v_cleared_ko
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reset_tournament_results_to_unplayed(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reset_tournament_results_to_unplayed(uuid, boolean) TO authenticated;

COMMENT ON FUNCTION public.reset_tournament_results_to_unplayed(uuid, boolean) IS
  'R7.1G: admin-only full result reset for re-sim; preserves match IDs, schedule, seeds, structure; clears KO participants.';
