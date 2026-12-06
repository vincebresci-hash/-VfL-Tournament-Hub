-- Release 7.1 — serialize starts when a field is EMPTY.
-- SELECT FOR UPDATE on live rows alone is a no-op when no live match exists;
-- two concurrent starts on a free field must not both succeed.
-- Fix: lock the tournament_fields row first, then re-check live occupancy.
-- Additive; reuses assert_field_has_no_other_live_match (no new RPCs/tables).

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
  v_field_ok boolean;
BEGIN
  IF p_field_id IS NULL THEN
    RAISE EXCEPTION 'Match has no field assigned' USING ERRCODE = '22023';
  END IF;

  -- Field sentinel lock: serializes all start attempts on this field,
  -- including the empty-field case where no live match row exists yet.
  SELECT true INTO v_field_ok
  FROM public.tournament_fields
  WHERE id = p_field_id
    AND tournament_id = p_tournament_id
  FOR UPDATE;

  IF v_field_ok IS NOT TRUE THEN
    RAISE EXCEPTION 'Field not found for tournament' USING ERRCODE = 'P0002';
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

COMMENT ON FUNCTION public.assert_field_has_no_other_live_match(uuid, uuid, uuid) IS
  'Max one live/paused match per field. Locks tournament_fields row so empty-field concurrent starts serialize.';
