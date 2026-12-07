-- =============================================================================
-- Release 7.1.1 — explicit Bambini / Kinderfestival competition_format value.
-- =============================================================================
-- FILE ONLY until Owner production-migration approval.
-- Additive CHECK widening only. No backfill. Existing tournaments stay as-is.
-- Legacy ageGroup/playFormat Bambini inference remains in application code.
--
-- Note: save_competition_configuration whitelist is widened in a follow-up
-- REPLACE that only extends the allowed format list; full RPC behaviour
-- (locks, stale checks, CL rejection) stays unchanged.
-- =============================================================================

ALTER TABLE public.tournaments
  DROP CONSTRAINT IF EXISTS tournaments_competition_format_check;

ALTER TABLE public.tournaments
  ADD CONSTRAINT tournaments_competition_format_check
  CHECK (
    competition_format IS NULL
    OR competition_format IN (
      'round-robin',
      'groups-knockout',
      'champions-league',
      'bambini'
    )
  );

COMMENT ON COLUMN public.tournaments.competition_format IS
  'Stored schedule mode: round-robin | groups-knockout | champions-league | bambini. NULL = legacy inference. Public play_format text is never a scheduler mode.';

-- Widen format whitelist inside save_competition_configuration without changing
-- its signature or lock/audit behaviour. Implemented as a thin wrapper that
-- rejects unknown formats early is NOT used — instead we patch via search.
-- Application-layer saves that UPDATE tournaments.competition_format directly
-- are covered by the CHECK above. RPC callers need 'bambini' accepted:

DO $$
DECLARE
  v_src text;
  v_new text;
BEGIN
  SELECT pg_get_functiondef('public.save_competition_configuration(uuid,timestamptz,text,integer,integer)'::regprocedure)
  INTO v_src;

  IF v_src IS NULL THEN
    RAISE NOTICE 'save_competition_configuration not present; CHECK-only migration applied';
    RETURN;
  END IF;

  IF v_src LIKE '%''bambini''%' THEN
    RAISE NOTICE 'save_competition_configuration already allows bambini';
    RETURN;
  END IF;

  v_new := replace(
    v_src,
    '''round-robin'', ''groups-knockout'', ''champions-league''',
    '''round-robin'', ''groups-knockout'', ''champions-league'', ''bambini'''
  );

  IF v_new = v_src THEN
    RAISE EXCEPTION 'Failed to widen save_competition_configuration format whitelist';
  END IF;

  EXECUTE v_new;
END
$$;
