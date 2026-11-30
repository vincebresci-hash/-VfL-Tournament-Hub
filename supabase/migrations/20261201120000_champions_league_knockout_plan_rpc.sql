-- =============================================================================
-- CL Release 6.1 §6 — atomic Champions League knockout-plan persistence (M4)
--
-- Replaces the previous delete+insert-over-RLS placeholder save with one
-- SECURITY DEFINER transaction. The whole bracket is replaced atomically:
--   - RBAC: tournaments.manage AND schedule.manage (same as the league apply).
--   - Locks the tournament row FOR UPDATE → serialises concurrent saves and,
--     together with p_expected_updated_at, gives optimistic concurrency.
--   - Never overwrites a knockout round that already has a result.
--   - DELETE + INSERT + link update run inside the function, so ANY failure
--     (constraint, connection loss) rolls the whole operation back and the
--     existing end round is preserved. No partial or duplicated end rounds.
--   - Seeds, kick-off times, fields and winner/loser links are written exactly
--     as planned. Participants stay NULL (placeholders) until qualification.
--   - The league phase (phase = 'group') is never touched.
--
-- Additive: creates one new function. No data is changed by this file.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.apply_champions_league_knockout_plan(
  p_tournament_id uuid,
  p_expected_updated_at timestamptz,
  p_matches jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET lock_timeout = '5s'
AS $function$
DECLARE
  v_format text;
  v_cutoff integer;
  v_updated_at timestamptz;
  v_played integer := 0;
  v_idmap jsonb;
  v_count integer := 0;
  v_new_updated_at timestamptz;
BEGIN
  IF auth.uid() IS NULL
    OR NOT public.has_rbac_permission('tournaments.manage')
    OR NOT public.has_rbac_permission('schedule.manage')
  THEN
    RETURN jsonb_build_object(
      'status', 'forbidden', 'code', 'FORBIDDEN',
      'error', 'Keine Berechtigung für diese Aktion.', 'matchCount', 0, 'updatedAt', NULL
    );
  END IF;

  -- Serialise concurrent saves and read the current version under the lock.
  SELECT competition_format, knockout_cutoff, updated_at
  INTO v_format, v_cutoff, v_updated_at
  FROM public.tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'status', 'validation_error', 'code', 'NOT_FOUND',
      'error', 'Das Turnier wurde nicht gefunden.', 'matchCount', 0, 'updatedAt', NULL
    );
  END IF;

  IF v_format IS DISTINCT FROM 'champions-league' OR v_cutoff IS NULL THEN
    RETURN jsonb_build_object(
      'status', 'validation_error', 'code', 'NOT_CHAMPIONS_LEAGUE',
      'error', 'Die Endrunden-Vorplanung steht nur für gespeicherte Champions-League-Turniere zur Verfügung.',
      'matchCount', 0, 'updatedAt', v_updated_at
    );
  END IF;

  IF p_expected_updated_at IS NOT NULL AND v_updated_at IS DISTINCT FROM p_expected_updated_at THEN
    RETURN jsonb_build_object(
      'status', 'stale', 'code', 'STALE_CONFIGURATION',
      'error', 'Die Turnierdaten haben sich seit dem Laden geändert. Bitte neu laden und erneut planen.',
      'matchCount', 0, 'updatedAt', v_updated_at
    );
  END IF;

  -- Never replace a knockout round that already carries a result.
  SELECT count(*) INTO v_played
  FROM public.tournament_matches
  WHERE tournament_id = p_tournament_id
    AND phase = 'knockout'
    AND (status = 'completed' OR home_score IS NOT NULL OR away_score IS NOT NULL);
  IF v_played > 0 THEN
    RETURN jsonb_build_object(
      'status', 'blocked', 'code', 'KNOCKOUT_RESULTS_EXIST',
      'error', 'Es gibt bereits gespielte Endrundenspiele. Die Endrunde wird nicht neu geplant.',
      'matchCount', 0, 'updatedAt', v_updated_at
    );
  END IF;

  IF p_matches IS NULL OR jsonb_typeof(p_matches) <> 'array' OR jsonb_array_length(p_matches) = 0 THEN
    RETURN jsonb_build_object(
      'status', 'validation_error', 'code', 'EMPTY_PLAN',
      'error', 'Es wurde keine Endrunde zum Speichern übergeben.', 'matchCount', 0, 'updatedAt', v_updated_at
    );
  END IF;

  -- Stable id per submitted match key (for the winner/loser links below).
  SELECT jsonb_object_agg(elem->>'key', gen_random_uuid())
  INTO v_idmap
  FROM jsonb_array_elements(p_matches) AS elem;

  -- Atomic replace: any failure after this point rolls back the DELETE too.
  DELETE FROM public.tournament_matches
  WHERE tournament_id = p_tournament_id AND phase = 'knockout';

  INSERT INTO public.tournament_matches (
    id, tournament_id, group_id, field_id,
    home_application_id, away_application_id, home_external_team_id, away_external_team_id,
    home_seed, away_seed, scheduled_at, duration_minutes, status, phase, round, sort_order, decided_by
  )
  SELECT
    (v_idmap->>(elem->>'key'))::uuid, p_tournament_id, NULL, NULLIF(elem->>'fieldId', '')::uuid,
    NULL, NULL, NULL, NULL,
    NULLIF(elem->>'homeSeed', '')::smallint, NULLIF(elem->>'awaySeed', '')::smallint,
    NULLIF(elem->>'scheduledAt', '')::timestamptz,
    COALESCE(NULLIF(elem->>'durationMinutes', '')::integer, 12),
    'scheduled', 'knockout', elem->>'round',
    COALESCE(NULLIF(elem->>'sortOrder', '')::integer, 0), 'regular'
  FROM jsonb_array_elements(p_matches) AS elem;
  GET DIAGNOSTICS v_count = ROW_COUNT;

  -- Resolve the winner/loser advancement links by key.
  UPDATE public.tournament_matches m
  SET
    next_match_id = CASE
      WHEN NULLIF(elem->>'nextKey', '') IS NOT NULL THEN (v_idmap->>(elem->>'nextKey'))::uuid ELSE NULL END,
    next_match_slot = NULLIF(elem->>'nextSlot', ''),
    loser_next_match_id = CASE
      WHEN NULLIF(elem->>'loserNextKey', '') IS NOT NULL THEN (v_idmap->>(elem->>'loserNextKey'))::uuid ELSE NULL END,
    loser_next_match_slot = NULLIF(elem->>'loserNextSlot', '')
  FROM jsonb_array_elements(p_matches) AS elem
  WHERE m.id = (v_idmap->>(elem->>'key'))::uuid
    AND m.tournament_id = p_tournament_id;

  -- Bump the version so a concurrent saver with a stale expected_updated_at fails.
  UPDATE public.tournaments SET updated_at = now() WHERE id = p_tournament_id
  RETURNING updated_at INTO v_new_updated_at;

  RETURN jsonb_build_object(
    'status', 'success', 'code', NULL, 'matchCount', v_count, 'updatedAt', v_new_updated_at
  );
END;
$function$;

COMMENT ON FUNCTION public.apply_champions_league_knockout_plan(uuid, timestamptz, jsonb) IS
  'CL Release 6.1 §6: atomic Champions League knockout placeholder save. RBAC + '
  'row lock + optimistic concurrency; replaces the resultless bracket in one '
  'transaction (rolls back fully on error, preserves the existing end round); '
  'never overwrites played matches; never touches the league phase.';

REVOKE ALL ON FUNCTION public.apply_champions_league_knockout_plan(uuid, timestamptz, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_champions_league_knockout_plan(uuid, timestamptz, jsonb) TO authenticated;
