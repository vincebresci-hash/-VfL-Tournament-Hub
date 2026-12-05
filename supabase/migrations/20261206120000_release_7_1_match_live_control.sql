-- Release 7.1B — additive live-control columns on tournament_matches.
-- Interim scores NEVER replace official home_score/away_score until finish RPC.
-- Local/CI apply only; production requires Freigabe.

ALTER TABLE public.tournament_matches
  ADD COLUMN IF NOT EXISTS live_home_score integer,
  ADD COLUMN IF NOT EXISTS live_away_score integer,
  ADD COLUMN IF NOT EXISTS live_home_penalties integer,
  ADD COLUMN IF NOT EXISTS live_away_penalties integer,
  ADD COLUMN IF NOT EXISTS actual_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS actual_ended_at timestamptz,
  ADD COLUMN IF NOT EXISTS paused_at timestamptz,
  ADD COLUMN IF NOT EXISTS pause_total_seconds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS predicted_kickoff_at timestamptz,
  ADD COLUMN IF NOT EXISTS row_version integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournament_matches_live_home_score_check'
  ) THEN
    ALTER TABLE public.tournament_matches
      ADD CONSTRAINT tournament_matches_live_home_score_check
      CHECK (live_home_score IS NULL OR live_home_score >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournament_matches_live_away_score_check'
  ) THEN
    ALTER TABLE public.tournament_matches
      ADD CONSTRAINT tournament_matches_live_away_score_check
      CHECK (live_away_score IS NULL OR live_away_score >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournament_matches_live_home_penalties_check'
  ) THEN
    ALTER TABLE public.tournament_matches
      ADD CONSTRAINT tournament_matches_live_home_penalties_check
      CHECK (live_home_penalties IS NULL OR live_home_penalties >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournament_matches_live_away_penalties_check'
  ) THEN
    ALTER TABLE public.tournament_matches
      ADD CONSTRAINT tournament_matches_live_away_penalties_check
      CHECK (live_away_penalties IS NULL OR live_away_penalties >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournament_matches_pause_total_seconds_check'
  ) THEN
    ALTER TABLE public.tournament_matches
      ADD CONSTRAINT tournament_matches_pause_total_seconds_check
      CHECK (pause_total_seconds >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournament_matches_row_version_check'
  ) THEN
    ALTER TABLE public.tournament_matches
      ADD CONSTRAINT tournament_matches_row_version_check
      CHECK (row_version >= 1);
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS tournament_matches_tournament_field_status_idx
  ON public.tournament_matches (tournament_id, field_id, status);

COMMENT ON COLUMN public.tournament_matches.live_home_score IS
  'R7.1 interim home goals for public live display; never used in standings/KO until finish.';
COMMENT ON COLUMN public.tournament_matches.live_away_score IS
  'R7.1 interim away goals for public live display; never used in standings/KO until finish.';
COMMENT ON COLUMN public.tournament_matches.row_version IS
  'R7.1 optimistic concurrency token for live control mutations.';

-- Atomic finish: copy interim → official, complete match, bump version.
CREATE OR REPLACE FUNCTION public.finish_live_match_result(
  p_match_id uuid,
  p_expected_row_version integer,
  p_home_score integer DEFAULT NULL,
  p_away_score integer DEFAULT NULL,
  p_decided_by text DEFAULT 'regular',
  p_home_penalties integer DEFAULT NULL,
  p_away_penalties integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.tournament_matches%ROWTYPE;
  v_home integer;
  v_away integer;
  v_home_pen integer;
  v_away_pen integer;
  v_decided text;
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

  IF v_match.status = 'completed' THEN
    -- Idempotent success when already completed with same official score intent.
    RETURN jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'match_id', v_match.id,
      'row_version', v_match.row_version,
      'status', v_match.status
    );
  END IF;

  IF v_match.status NOT IN ('live', 'scheduled') THEN
    RAISE EXCEPTION 'Match cannot be finished from status %', v_match.status
      USING ERRCODE = '22023';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  v_home := COALESCE(p_home_score, v_match.live_home_score, v_match.home_score);
  v_away := COALESCE(p_away_score, v_match.live_away_score, v_match.away_score);

  IF v_home IS NULL OR v_away IS NULL OR v_home < 0 OR v_away < 0 THEN
    RAISE EXCEPTION 'Scores required to finish' USING ERRCODE = '22023';
  END IF;

  v_decided := COALESCE(NULLIF(btrim(p_decided_by), ''), 'regular');
  IF v_decided NOT IN ('regular', 'penalties') THEN
    RAISE EXCEPTION 'Invalid decided_by' USING ERRCODE = '22023';
  END IF;

  v_home_pen := COALESCE(p_home_penalties, v_match.live_home_penalties);
  v_away_pen := COALESCE(p_away_penalties, v_match.live_away_penalties);

  IF v_decided = 'penalties' AND (v_home_pen IS NULL OR v_away_pen IS NULL) THEN
    RAISE EXCEPTION 'Penalty scores required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.tournament_matches
  SET
    home_score = v_home,
    away_score = v_away,
    decided_by = v_decided,
    home_penalties = CASE WHEN v_decided = 'penalties' THEN v_home_pen ELSE home_penalties END,
    away_penalties = CASE WHEN v_decided = 'penalties' THEN v_away_pen ELSE away_penalties END,
    status = 'completed',
    actual_ended_at = COALESCE(actual_ended_at, now()),
    paused_at = NULL,
    live_home_score = NULL,
    live_away_score = NULL,
    live_home_penalties = NULL,
    live_away_penalties = NULL,
    manual_override = true,
    row_version = row_version + 1,
    updated_at = now()
  WHERE id = v_match.id
    AND row_version = p_expected_row_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'match_id', v_match.id,
    'row_version', p_expected_row_version + 1,
    'status', 'completed',
    'home_score', v_home,
    'away_score', v_away
  );
END;
$$;

REVOKE ALL ON FUNCTION public.finish_live_match_result(uuid, integer, integer, integer, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finish_live_match_result(uuid, integer, integer, integer, text, integer, integer) TO authenticated;
