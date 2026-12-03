-- R7 Phase D — race-safe database guard for completed tournaments.
--
-- The application-level guard (requireEditableTournament) reads the tournament
-- status and then writes, leaving a TOCTOU window: a mutation that passed the
-- guard just before the tournament was completed could still write afterwards.
-- This BEFORE trigger closes that window by re-checking the parent tournament's
-- status inside the SAME transaction as every match write, so a completed
-- tournament's schedule and results are immutable until it is explicitly
-- reopened (status -> active, which the reopen flow does before any edit).
--
-- Additive and backward compatible: it only rejects writes that the product
-- already forbids. Completing a tournament updates `tournaments`, not matches,
-- so completion itself is never blocked. A match whose parent row is gone
-- (defensive; a tournament with matches cannot be hard-deleted because
-- applications are ON DELETE RESTRICT) is allowed through.

CREATE OR REPLACE FUNCTION public.reject_completed_tournament_match_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_status public.tournament_status;
BEGIN
  SELECT t.status
  INTO v_status
  FROM public.tournaments AS t
  WHERE t.id = COALESCE(NEW.tournament_id, OLD.tournament_id);

  IF v_status = 'completed'::public.tournament_status THEN
    RAISE EXCEPTION
      'Das Turnier ist abgeschlossen. Spielplan und Ergebnisse können erst nach einer Wiedereröffnung geändert werden.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

COMMENT ON FUNCTION public.reject_completed_tournament_match_mutation() IS
  'R7 Phase D: race-safe guard — blocks inserts/updates/deletes on matches of a completed tournament; reopening (status -> active) restores editability.';

DROP TRIGGER IF EXISTS trg_reject_completed_tournament_match_mutation
  ON public.tournament_matches;

CREATE TRIGGER trg_reject_completed_tournament_match_mutation
  BEFORE INSERT OR UPDATE OR DELETE ON public.tournament_matches
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_completed_tournament_match_mutation();
