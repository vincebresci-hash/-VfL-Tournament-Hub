-- R7 Phase D — PG17 contract for the race-safe completed-tournament match lock.
-- Proves the DB trigger blocks inserts/updates/deletes on a completed
-- tournament's matches (regardless of role), preserves stored data, and that
-- reopening restores editability. Results go to public.test_results.

BEGIN;

-- Fixture: two active tournaments, two accepted teams, and three played matches.
INSERT INTO public.tournaments (id, slug, name, age_group, date, status)
VALUES
  (
    '0bC00000-0000-4000-8000-000000000001',
    'completed-lock-fixture',
    'Completed Lock Fixture',
    'U13',
    DATE '2027-02-01',
    'active'
  ),
  (
    '0bC00000-0000-4000-8000-000000000002',
    'completed-lock-active-target',
    'Completed Lock Active Target',
    'U13',
    DATE '2027-02-02',
    'active'
  );

INSERT INTO public.applications (id, tournament_id, club_name, team_name, age_group, contact_email, status)
VALUES
  ('0bC00000-0000-4000-8000-000000000011', '0bC00000-0000-4000-8000-000000000001', 'Club A', 'Team A', 'U13', 'locka@example.test', 'accepted'::public.application_status),
  ('0bC00000-0000-4000-8000-000000000012', '0bC00000-0000-4000-8000-000000000001', 'Club B', 'Team B', 'U13', 'lockb@example.test', 'accepted'::public.application_status);

INSERT INTO public.tournament_matches
  (id, tournament_id, home_application_id, away_application_id, phase, round, status, sort_order, home_score, away_score)
VALUES
  ('0bC00000-0000-4000-8000-000000000021', '0bC00000-0000-4000-8000-000000000001', '0bC00000-0000-4000-8000-000000000011', '0bC00000-0000-4000-8000-000000000012', 'group', NULL, 'completed', 1, 2, 1),
  ('0bC00000-0000-4000-8000-000000000022', '0bC00000-0000-4000-8000-000000000001', '0bC00000-0000-4000-8000-000000000011', '0bC00000-0000-4000-8000-000000000012', 'knockout', 'final', 'completed', 2, 3, 2),
  ('0bC00000-0000-4000-8000-000000000023', '0bC00000-0000-4000-8000-000000000002', NULL, NULL, 'knockout', 'final', 'scheduled', 1, NULL, NULL);

-- Baseline: while active, a result update succeeds.
DO $$
DECLARE v_ok boolean := false;
BEGIN
  BEGIN
    UPDATE public.tournament_matches SET home_score = 4
    WHERE id = '0bC00000-0000-4000-8000-000000000021';
    v_ok := true;
  EXCEPTION WHEN OTHERS THEN v_ok := false;
  END;
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('completed-lock', 'active tournament allows a match result update', v_ok, 'update while status=active');
END $$;

-- Complete the tournament (status + lifecycle_state, as the app does).
UPDATE public.tournaments
SET status = 'completed', lifecycle_state = 'completed'
WHERE id = '0bC00000-0000-4000-8000-000000000001';

-- 1) UPDATE a result on a completed tournament → blocked.
DO $$
DECLARE v_blocked boolean := false;
BEGIN
  BEGIN
    UPDATE public.tournament_matches SET home_score = 9
    WHERE id = '0bC00000-0000-4000-8000-000000000021';
  EXCEPTION WHEN OTHERS THEN v_blocked := true;
  END;
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('completed-lock', 'completed tournament rejects a match result update', v_blocked, 'trigger raised on UPDATE');
END $$;

-- 2) INSERT a new match into a completed tournament → blocked.
DO $$
DECLARE v_blocked boolean := false;
BEGIN
  BEGIN
    INSERT INTO public.tournament_matches
      (tournament_id, home_application_id, away_application_id, phase, status, sort_order)
    VALUES
      ('0bC00000-0000-4000-8000-000000000001', '0bC00000-0000-4000-8000-000000000011', '0bC00000-0000-4000-8000-000000000012', 'knockout', 'scheduled', 9);
  EXCEPTION WHEN OTHERS THEN v_blocked := true;
  END;
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('completed-lock', 'completed tournament rejects inserting a new match', v_blocked, 'trigger raised on INSERT');
END $$;

-- 3) DELETE a match from a completed tournament → blocked.
DO $$
DECLARE v_blocked boolean := false;
BEGIN
  BEGIN
    DELETE FROM public.tournament_matches
    WHERE id = '0bC00000-0000-4000-8000-000000000022';
  EXCEPTION WHEN OTHERS THEN v_blocked := true;
  END;
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('completed-lock', 'completed tournament rejects deleting a match', v_blocked, 'trigger raised on DELETE');
END $$;

-- 4) UPDATE cannot move a match out of a completed tournament. OLD matters.
DO $$
DECLARE v_blocked boolean := false;
BEGIN
  BEGIN
    UPDATE public.tournament_matches
    SET tournament_id = '0bC00000-0000-4000-8000-000000000002'
    WHERE id = '0bC00000-0000-4000-8000-000000000021';
  EXCEPTION WHEN OTHERS THEN v_blocked := true;
  END;
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('completed-lock', 'completed source rejects moving a match to an active tournament', v_blocked, 'trigger checked OLD.tournament_id');
END $$;

-- 5) UPDATE cannot move a match into a completed tournament. NEW matters.
DO $$
DECLARE v_blocked boolean := false;
BEGIN
  BEGIN
    UPDATE public.tournament_matches
    SET tournament_id = '0bC00000-0000-4000-8000-000000000001'
    WHERE id = '0bC00000-0000-4000-8000-000000000023';
  EXCEPTION WHEN OTHERS THEN v_blocked := true;
  END;
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('completed-lock', 'active source rejects moving a match into a completed tournament', v_blocked, 'trigger checked NEW.tournament_id');
END $$;

-- 6) Stored results, schedule, and tournament assignments survived every block.
INSERT INTO public.test_results (suite, name, ok, detail)
SELECT
  'completed-lock',
  'stored results and schedule are unchanged after blocked mutations',
  (SELECT home_score FROM public.tournament_matches WHERE id = '0bC00000-0000-4000-8000-000000000021') = 4
    AND (SELECT count(*) FROM public.tournament_matches WHERE tournament_id = '0bC00000-0000-4000-8000-000000000001') = 2
    AND (SELECT tournament_id FROM public.tournament_matches WHERE id = '0bC00000-0000-4000-8000-000000000021') = '0bC00000-0000-4000-8000-000000000001'
    AND (SELECT tournament_id FROM public.tournament_matches WHERE id = '0bC00000-0000-4000-8000-000000000023') = '0bC00000-0000-4000-8000-000000000002',
  'home_score=' || (SELECT home_score FROM public.tournament_matches WHERE id = '0bC00000-0000-4000-8000-000000000021')::text
    || ', source_matches=' || (SELECT count(*) FROM public.tournament_matches WHERE tournament_id = '0bC00000-0000-4000-8000-000000000001')::text
    || ', active_target_match=' || (SELECT tournament_id FROM public.tournament_matches WHERE id = '0bC00000-0000-4000-8000-000000000023')::text;

-- 7) Reopen (status -> active) restores editability.
UPDATE public.tournaments
SET status = 'active', lifecycle_state = 'knockout_stage'
WHERE id = '0bC00000-0000-4000-8000-000000000001';

DO $$
DECLARE v_ok boolean := false;
BEGIN
  BEGIN
    UPDATE public.tournament_matches SET home_score = 5
    WHERE id = '0bC00000-0000-4000-8000-000000000021';
    v_ok := true;
  EXCEPTION WHEN OTHERS THEN v_ok := false;
  END;
  INSERT INTO public.test_results (suite, name, ok, detail)
  VALUES ('completed-lock', 'reopened tournament allows match edits again', v_ok, 'update after reopen');
END $$;

-- Cleanup (tournament is active again, so deletes are allowed).
DELETE FROM public.tournament_matches
WHERE tournament_id IN (
  '0bC00000-0000-4000-8000-000000000001',
  '0bC00000-0000-4000-8000-000000000002'
);
DELETE FROM public.applications WHERE tournament_id = '0bC00000-0000-4000-8000-000000000001';
DELETE FROM public.tournaments
WHERE id IN (
  '0bC00000-0000-4000-8000-000000000001',
  '0bC00000-0000-4000-8000-000000000002'
);

COMMIT;
