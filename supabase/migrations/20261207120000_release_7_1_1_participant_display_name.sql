-- =============================================================================
-- Release 7.1.1 — tournament-scoped participant display name overrides.
-- =============================================================================
-- FILE ONLY until Owner production-migration approval.
-- Additive. Does not mutate official club names, application source names,
-- participant IDs, logos, groups, or matches. No backfill of existing rows.
-- =============================================================================

ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS display_name_manual_override boolean NOT NULL DEFAULT false;

ALTER TABLE public.tournament_external_teams
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS display_name_manual_override boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.applications.display_name IS
  'Optional tournament-scoped display name for this accepted application participant.';
COMMENT ON COLUMN public.applications.display_name_manual_override IS
  'When true, applications.display_name is preferred over automatic name derivation.';
COMMENT ON COLUMN public.tournament_external_teams.display_name IS
  'Optional tournament-scoped display name for this external/manual participant.';
COMMENT ON COLUMN public.tournament_external_teams.display_name_manual_override IS
  'When true, tournament_external_teams.display_name is preferred over automatic name derivation.';

-- Public roster: expose optional display override (applications only; external
-- teams continue to load via app queries). OUT row type changes → DROP first.
DROP FUNCTION IF EXISTS public.tournament_public_roster(text);

CREATE OR REPLACE FUNCTION public.tournament_public_roster(p_slug text)
RETURNS TABLE (
  application_id uuid,
  club_name text,
  team_name text,
  age_group text,
  birth_year integer,
  group_id uuid,
  group_name text,
  group_sort_order integer,
  club_id uuid,
  logo_url text,
  display_name text,
  display_name_manual_override boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    applications.id,
    applications.club_name,
    applications.team_name,
    applications.age_group,
    applications.birth_year,
    tournament_groups.id,
    tournament_groups.name,
    tournament_groups.sort_order,
    applications.club_id,
    CASE
      WHEN applications.logo_manual_override
        AND applications.logo_url IS NOT NULL
        AND btrim(applications.logo_url) <> ''
        THEN applications.logo_url
      ELSE clubs.logo_url
    END,
    CASE
      WHEN applications.display_name_manual_override
        AND applications.display_name IS NOT NULL
        AND btrim(applications.display_name) <> ''
        THEN btrim(applications.display_name)
      ELSE NULL
    END,
    applications.display_name_manual_override
  FROM public.tournaments
  JOIN public.applications
    ON applications.tournament_id = tournaments.id
  LEFT JOIN public.clubs
    ON clubs.id = applications.club_id
  LEFT JOIN public.tournament_group_members
    ON tournament_group_members.application_id = applications.id
  LEFT JOIN public.tournament_groups
    ON tournament_groups.id = tournament_group_members.group_id
    AND tournament_groups.tournament_id = tournaments.id
  WHERE tournaments.slug = p_slug
    AND tournaments.archived_at IS NULL
    AND applications.status = 'accepted'::public.application_status;
$$;

REVOKE ALL ON FUNCTION public.tournament_public_roster(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tournament_public_roster(text) TO anon, authenticated;
