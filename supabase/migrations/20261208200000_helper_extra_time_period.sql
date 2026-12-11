-- =============================================================================
-- Release 7.1.1 Hotfix — formal extra time (Verlängerung) for KO draws.
-- =============================================================================
-- PREPARED ONLY. This file intentionally lives OUTSIDE supabase/migrations/.
-- Do NOT apply to the shared Preview≡Production database without a separate,
-- explicit Owner-Freigabe (see EXTRA-TIME-MIGRATIONS-PREFLIGHT.md).
-- Loaded only by supabase/tests/release_7_1_1_helper_extra_time.sql inside the
-- disposable PostgreSQL cluster of scripts/competition-postgres/run.mjs.
--
-- Additive only:
--   * tournaments.extra_time_minutes           (NULL/0 = disabled)
--   * tournament_matches.extra_time_started_at / extra_time_minutes /
--     extra_time_pause_base_seconds            (NULL until extra time starts)
--   * trigger: any reset to "not started" (actual_started_at → NULL) clears
--     extra-time state, covering helper live reset, admin match reset and
--     admin tournament reset without rewriting those functions
--   * RPC helper_start_extra_time (service_role EXECUTE only)
-- No table grants change. No existing function body changes. No backfill.
-- =============================================================================

ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS extra_time_minutes integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournaments_extra_time_minutes_check'
  ) THEN
    ALTER TABLE public.tournaments
      ADD CONSTRAINT tournaments_extra_time_minutes_check
      CHECK (extra_time_minutes IS NULL OR extra_time_minutes BETWEEN 0 AND 30);
  END IF;
END
$$;

COMMENT ON COLUMN public.tournaments.extra_time_minutes IS
  'R7.1.1: minutes of the single extra-time period for KO draws. NULL or 0 = no extra time. Never used for Bambini (RPC rejects).';

ALTER TABLE public.tournament_matches
  ADD COLUMN IF NOT EXISTS extra_time_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS extra_time_minutes integer,
  ADD COLUMN IF NOT EXISTS extra_time_pause_base_seconds integer;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournament_matches_extra_time_shape_check'
  ) THEN
    ALTER TABLE public.tournament_matches
      ADD CONSTRAINT tournament_matches_extra_time_shape_check
      CHECK (
        (
          extra_time_started_at IS NULL
          AND extra_time_minutes IS NULL
          AND extra_time_pause_base_seconds IS NULL
        )
        OR (
          extra_time_started_at IS NOT NULL
          AND extra_time_minutes IS NOT NULL
          AND extra_time_minutes BETWEEN 1 AND 30
          AND extra_time_pause_base_seconds IS NOT NULL
          AND extra_time_pause_base_seconds >= 0
        )
      );
  END IF;
END
$$;

COMMENT ON COLUMN public.tournament_matches.extra_time_started_at IS
  'R7.1.1: server time the explicit extra-time period started. NULL = no extra time.';
COMMENT ON COLUMN public.tournament_matches.extra_time_minutes IS
  'R7.1.1: extra-time minutes snapshotted from tournaments.extra_time_minutes at start.';
COMMENT ON COLUMN public.tournament_matches.extra_time_pause_base_seconds IS
  'R7.1.1: pause_total_seconds at extra-time start; extra-time pauses = pause_total_seconds - base.';

-- Reset contract: whenever a match returns to "not started", extra-time state
-- goes with it. All reset paths null actual_started_at.
CREATE OR REPLACE FUNCTION public.clear_match_extra_time_on_reset()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.extra_time_started_at := NULL;
  NEW.extra_time_minutes := NULL;
  NEW.extra_time_pause_base_seconds := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_clear_match_extra_time_on_reset ON public.tournament_matches;

CREATE TRIGGER trg_clear_match_extra_time_on_reset
  BEFORE UPDATE ON public.tournament_matches
  FOR EACH ROW
  WHEN (NEW.actual_started_at IS NULL AND NEW.extra_time_started_at IS NOT NULL)
  EXECUTE FUNCTION public.clear_match_extra_time_on_reset();

COMMENT ON FUNCTION public.clear_match_extra_time_on_reset() IS
  'R7.1.1: clears extra_time_* whenever a match is reset to not started (actual_started_at NULL).';

CREATE OR REPLACE FUNCTION public.helper_start_extra_time(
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
  v_tournament public.tournaments%ROWTYPE;
  v_now timestamptz := now();
  v_pause_total integer;
  v_elapsed_seconds numeric;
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

  IF v_match.status IS DISTINCT FROM 'live' THEN
    RAISE EXCEPTION 'Match is not live' USING ERRCODE = '22023';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_match.tournament_id);

  SELECT * INTO v_tournament
  FROM public.tournaments
  WHERE id = v_match.tournament_id;

  -- Bambini never gets extra time: explicit format, or legacy inference
  -- mirroring tournament-navigation.ts (Champions League is never demoted).
  IF COALESCE(v_tournament.extra_time_minutes, 0) <= 0
    OR v_tournament.competition_format = 'bambini'
    OR (
      v_tournament.competition_format IS DISTINCT FROM 'champions-league'
      AND (
        COALESCE(v_tournament.age_group, '') ~* '\m(bambini|g-?jugend|minis?)\M'
        OR COALESCE(v_tournament.play_format, '') ~* '\m(bambini|kinderfestival|funino)\M'
        OR COALESCE(v_tournament.play_format, '') ~* '\mohne\s+(ergebnisse?|wertung|tabelle)\M'
      )
    )
  THEN
    RAISE EXCEPTION 'Extra time not configured' USING ERRCODE = '22023';
  END IF;

  IF v_match.extra_time_started_at IS NOT NULL THEN
    RAISE EXCEPTION 'Extra time already started' USING ERRCODE = '22023';
  END IF;

  IF v_match.phase IS DISTINCT FROM 'knockout'
    OR v_match.live_home_score IS NULL
    OR v_match.live_away_score IS NULL
    OR v_match.live_home_score <> v_match.live_away_score
  THEN
    RAISE EXCEPTION 'Extra time requires knockout draw' USING ERRCODE = '22023';
  END IF;

  IF v_match.actual_started_at IS NULL THEN
    RAISE EXCEPTION 'Regulation time not over' USING ERRCODE = '22023';
  END IF;

  -- Same formula as the client countdown: elapsed = now - start - pauses.
  v_pause_total := v_match.pause_total_seconds + CASE
    WHEN v_match.paused_at IS NOT NULL
      THEN GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (v_now - v_match.paused_at)))::integer)
    ELSE 0
  END;
  v_elapsed_seconds :=
    EXTRACT(EPOCH FROM (v_now - v_match.actual_started_at)) - v_pause_total;

  IF v_elapsed_seconds < v_match.duration_minutes * 60 THEN
    RAISE EXCEPTION 'Regulation time not over' USING ERRCODE = '22023';
  END IF;

  v_next_version := v_match.row_version + 1;

  -- A pause taken at 00:00 is folded into pause_total so the extra-time clock
  -- starts running immediately and only counts pauses taken after this point.
  UPDATE public.tournament_matches
  SET
    extra_time_started_at = v_now,
    extra_time_minutes = v_tournament.extra_time_minutes,
    extra_time_pause_base_seconds = v_pause_total,
    pause_total_seconds = v_pause_total,
    paused_at = NULL,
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
    'helper.extra_time.start',
    'tournament_match',
    v_match.id,
    jsonb_build_object(
      'field_id', v_match.field_id,
      'extra_time_minutes', v_tournament.extra_time_minutes,
      'was_paused', v_match.paused_at IS NOT NULL,
      'row_version', v_next_version
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'match_id', v_match.id,
    'status', 'live',
    'extra_time_started_at', v_now,
    'extra_time_minutes', v_tournament.extra_time_minutes,
    'row_version', v_next_version
  );
END;
$$;

REVOKE ALL ON FUNCTION public.helper_start_extra_time(text, uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.helper_start_extra_time(text, uuid, integer) FROM anon;
REVOKE ALL ON FUNCTION public.helper_start_extra_time(text, uuid, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.helper_start_extra_time(text, uuid, integer) TO service_role;

COMMENT ON FUNCTION public.helper_start_extra_time(text, uuid, integer) IS
  'R7.1.1 PREPARED: helper session-scoped explicit start of one extra-time period for a live KO draw after regulation; tournament config required; never Bambini; never automatic.';
