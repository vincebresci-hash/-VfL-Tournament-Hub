-- =============================================================================
-- CL Release 6.1 §E — knockout seed placeholders (migration M3)
--
-- Lets the full final round be planned and saved BEFORE qualification, without
-- inventing fake teams. A first-round knockout slot can carry the league rank
-- (home_seed / away_seed) it will be filled from, while its participant stays
-- NULL until the league phase completes. Later rounds keep using the existing
-- next_match_id / loser_next_match_id links; no seed is needed there.
--
-- After the league finishes, the real qualified team for each rank is written
-- into the matching slot (home/away participant), while the saved kick-off time,
-- field and links are preserved.
--
-- Purely additive: two nullable columns + CHECK constraints. Existing rows
-- (Release 6 schedules, group knockouts, saved brackets) keep NULL seeds and are
-- unchanged. No data is migrated, converted or deleted.
-- =============================================================================

ALTER TABLE public.tournament_matches
  ADD COLUMN IF NOT EXISTS home_seed smallint,
  ADD COLUMN IF NOT EXISTS away_seed smallint;

COMMENT ON COLUMN public.tournament_matches.home_seed IS
  'CL Release 6.1 §E: league rank that fills the home slot of a first-round '
  'knockout placeholder (1..16). NULL for group knockouts and already-filled slots.';
COMMENT ON COLUMN public.tournament_matches.away_seed IS
  'CL Release 6.1 §E: league rank that fills the away slot of a first-round '
  'knockout placeholder (1..16). NULL for group knockouts and already-filled slots.';

DO $$
BEGIN
  -- Seeds only make sense on a knockout match and within a sane rank range.
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournament_matches_home_seed_check'
  ) THEN
    ALTER TABLE public.tournament_matches
      ADD CONSTRAINT tournament_matches_home_seed_check
      CHECK (
        home_seed IS NULL
        OR (phase = 'knockout' AND home_seed BETWEEN 1 AND 16)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournament_matches_away_seed_check'
  ) THEN
    ALTER TABLE public.tournament_matches
      ADD CONSTRAINT tournament_matches_away_seed_check
      CHECK (
        away_seed IS NULL
        OR (phase = 'knockout' AND away_seed BETWEEN 1 AND 16)
      );
  END IF;

  -- The two seeds of one match must differ (a team never plays itself).
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tournament_matches_distinct_seed_check'
  ) THEN
    ALTER TABLE public.tournament_matches
      ADD CONSTRAINT tournament_matches_distinct_seed_check
      CHECK (home_seed IS NULL OR away_seed IS NULL OR home_seed <> away_seed);
  END IF;
END
$$;
