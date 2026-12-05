-- =============================================================================
-- Release 7.0.2 — public club identity (name + logo) for tournament display
--
-- Problem: loadClubIdentityMap reads public.clubs directly. RLS policy
-- clubs_select_own_or_admin blocks anon/public readers, so canonical clubs.name
-- is missing and denormalized applications.club_name is used instead. That can
-- merge unrelated clubs into the same-club numbering set
-- (e.g. Normannia → "VfL Kirchheim 3").
--
-- Fix: narrowly scoped SECURITY DEFINER RPC parallel to club_logo_urls, returning
-- only id / name / logo_url for clubs that appear on a publicly visible tournament
-- (accepted application or external team). No blanket clubs SELECT. No private
-- club columns. search_path fixed. EXECUTE only for anon + authenticated.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.club_public_identity(p_club_ids uuid[])
RETURNS TABLE (
  id uuid,
  name text,
  logo_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT c.id, c.name, c.logo_url
  FROM public.clubs c
  WHERE p_club_ids IS NOT NULL
    AND cardinality(p_club_ids) > 0
    AND c.id = ANY (p_club_ids)
    AND EXISTS (
      SELECT 1
      FROM public.applications a
      JOIN public.tournaments t ON t.id = a.tournament_id
      WHERE a.club_id = c.id
        AND a.status = 'accepted'::public.application_status
        AND public.can_view_archived_tournament(t.archived_at)
      UNION ALL
      SELECT 1
      FROM public.tournament_external_teams e
      JOIN public.tournaments t ON t.id = e.tournament_id
      WHERE e.club_id = c.id
        AND public.can_view_archived_tournament(t.archived_at)
    );
$$;

COMMENT ON FUNCTION public.club_public_identity(uuid[]) IS
  'Release 7.0.2: public tournament club identity (id, name, logo_url) for clubs '
  'that appear on a publicly visible tournament. SECURITY DEFINER bypasses clubs '
  'RLS without exposing private club columns. Empty/NULL input returns no rows.';

REVOKE ALL ON FUNCTION public.club_public_identity(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.club_public_identity(uuid[]) TO anon, authenticated;
