-- R7 Phase D — race-safe database guard for completed tournaments.
--
-- The application-level guard (requireEditableTournament) reads the tournament
-- status and then writes, leaving a TOCTOU window: a mutation that passed the
-- guard just before the tournament was completed could still write afterwards.
-- This BEFORE trigger closes that window by taking a conflicting row lock on
-- every affected parent tournament and checking its status while that lock is
-- held. Tournament completion updates the same parent row, so completion and
-- match writes share one serialization point under PostgreSQL READ COMMITTED.
-- The lock either precedes completion (the match commits first) or waits for it
-- and then sees the committed completed status. A completed tournament's
-- schedule and results are immutable until it is explicitly reopened
-- (status -> active, which the reopen flow does before any edit).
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
  v_old_tournament_id uuid;
  v_new_tournament_id uuid;
  v_tournament_id uuid;
  v_status public.tournament_status;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_new_tournament_id := NEW.tournament_id;
  ELSIF TG_OP = 'UPDATE' THEN
    v_old_tournament_id := OLD.tournament_id;
    v_new_tournament_id := NEW.tournament_id;
  ELSIF TG_OP = 'DELETE' THEN
    v_old_tournament_id := OLD.tournament_id;
  ELSE
    RAISE EXCEPTION 'Unsupported tournament_matches trigger operation: %', TG_OP;
  END IF;

  -- FOR UPDATE deliberately conflicts with the row lock taken by an UPDATE of
  -- tournaments.status. Lock OLD and NEW parents in UUID order so cross-
  -- tournament moves cannot bypass the source and opposite moves use the same
  -- lock order. Under READ COMMITTED, a waiter receives the latest committed
  -- row version after the competing transaction finishes.
  FOR v_tournament_id, v_status IN
    SELECT t.id, t.status
    FROM public.tournaments AS t
    WHERE t.id = v_old_tournament_id
       OR t.id = v_new_tournament_id
    ORDER BY t.id
    FOR UPDATE OF t
  LOOP
    IF v_status = 'completed'::public.tournament_status THEN
      RAISE EXCEPTION
        'Das Turnier ist abgeschlossen. Spielplan und Ergebnisse können erst nach einer Wiedereröffnung geändert werden.'
        USING ERRCODE = 'check_violation';
    END IF;
  END LOOP;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.reject_completed_tournament_match_mutation() IS
  'R7 Phase D: row-lock synchronized guard — locks and checks OLD/NEW tournament parents, blocks match mutations when either parent is completed, and restores editability after reopening.';

DROP TRIGGER IF EXISTS trg_reject_completed_tournament_match_mutation
  ON public.tournament_matches;

CREATE TRIGGER trg_reject_completed_tournament_match_mutation
  BEFORE INSERT OR UPDATE OR DELETE ON public.tournament_matches
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_completed_tournament_match_mutation();
