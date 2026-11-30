-- =============================================================================
-- CL Release 6.1 §A — name-based club identity (migration M2)
--
-- Goal: the Champions League same-club protection must no longer require a
-- stored club_id for every team. The club is now derived conservatively from
-- authoritative server data: the stored club_id OR a normalised, variant-
-- stripped team/club name. Teams without a club_id are still protected.
--
-- Security: the public entry point apply_champions_league_league_phase is the
-- only client-callable function (the private *_validated_core_v1 has no grants).
-- The authoritative same-club check therefore stays INSIDE this SECURITY
-- DEFINER wrapper, computed entirely from DB columns — never from client input.
-- A manipulated direct RPC call that pairs two same-club teams is still
-- rejected before any schedule mutation. RLS, auth and authorization are
-- unchanged (the existing tournaments.manage + schedule.manage checks remain).
--
-- Safety vs. the application resolver: public.cl_club_name_key strips the same
-- team-variant suffixes as the TypeScript clubCanonicalKey but is no more
-- aggressive, so the DB rejection set is a subset of the application's
-- tournament-scoped union-find. The DB check can therefore never reject a
-- schedule the honest admin path generated; it only adds an independent backstop
-- against direct/manipulated calls. (Residual: a club whose teams carry
-- genuinely different names where only some have a club_id is linked by the app
-- resolver but, if submitted via a crafted direct call, may escape the DB
-- pairwise check. This is not reachable from the application UI.)
--
-- Additive and reversible: see the matching down notes in the release runbook.
-- No production data is changed by this file; it only redefines functions.
-- =============================================================================

-- Conservative canonical name key. Mirrors clubCanonicalKey: fold common
-- diacritics, drop non-alphanumerics, collapse whitespace, then strip trailing
-- team-variant markers (1-2 digit numbers, roman numerals, single letters,
-- U-age codes). Returns NULL when nothing usable remains.
CREATE OR REPLACE FUNCTION public.cl_club_name_key(p_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $cl_name_key$
  WITH normalized AS (
    SELECT btrim(regexp_replace(
      lower(translate(
        COALESCE(p_name, ''),
        'àáâãäåāăąçćčèéêëēĕėęěìíîïĩīĭįñńòóôõöøōŏőùúûüũūŭůűųýÿßæœ',
        'aaaaaaaaaccceeeeeeeeeiiiiiiiiinnoooooooooouuuuuuuuuyysaeoe'
      )),
      '[^a-z0-9]+', ' ', 'g'
    )) AS s
  ), s1 AS (
    SELECT regexp_replace(s, '[[:space:]]+([0-9]{1,2}|i{1,3}|iv|v|vi{0,3}|[a-d]|u[[:space:]]?[0-9]{1,2}|[ivx]+)$', '') AS s FROM normalized
  ), s2 AS (
    SELECT regexp_replace(s, '[[:space:]]+([0-9]{1,2}|i{1,3}|iv|v|vi{0,3}|[a-d]|u[[:space:]]?[0-9]{1,2}|[ivx]+)$', '') AS s FROM s1
  ), s3 AS (
    SELECT regexp_replace(s, '[[:space:]]+([0-9]{1,2}|i{1,3}|iv|v|vi{0,3}|[a-d]|u[[:space:]]?[0-9]{1,2}|[ivx]+)$', '') AS s FROM s2
  ), s4 AS (
    SELECT regexp_replace(s, '[[:space:]]+([0-9]{1,2}|i{1,3}|iv|v|vi{0,3}|[a-d]|u[[:space:]]?[0-9]{1,2}|[ivx]+)$', '') AS s FROM s3
  )
  -- A usable key must carry at least two alphanumeric characters.
  SELECT CASE
    WHEN length(regexp_replace(btrim(s), '[^a-z0-9]', '', 'g')) >= 2 THEN btrim(s)
    ELSE NULL
  END
  FROM s4;
$cl_name_key$;

COMMENT ON FUNCTION public.cl_club_name_key(text) IS
  'CL Release 6.1 §A: conservative canonical club-name key (variant-stripped). '
  'Backstop normaliser for same-club enforcement; no more aggressive than the '
  'application clubCanonicalKey so DB rejections stay a subset of the app resolver.';

-- Redefine the public wrapper: drop the mandatory-club_id block and enforce
-- same-club from the DB-derived identity (club_id OR canonical name key).
CREATE OR REPLACE FUNCTION public.apply_champions_league_league_phase(
  p_tournament_id uuid,
  p_expected_updated_at timestamptz,
  p_league_matches_per_team integer,
  p_knockout_cutoff integer,
  p_restrict_same_club boolean,
  p_confirm_replace boolean,
  p_matches jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET lock_timeout = '5s'
AS $function$
DECLARE
  v_same_club_pair boolean := false;
BEGIN
  IF auth.uid() IS NULL
    OR NOT public.has_rbac_permission('tournaments.manage')
    OR NOT public.has_rbac_permission('schedule.manage')
  THEN
    RETURN jsonb_build_object(
      'status', 'forbidden',
      'code', 'FORBIDDEN',
      'error', 'Keine Berechtigung für diese Aktion.',
      'updatedAt', NULL,
      'groupId', NULL,
      'matchCount', 0
    );
  END IF;

  -- Locks before reading identities. The existing five child-table triggers
  -- take the same parent lock, so applications, external participants, groups,
  -- memberships and matches cannot change between validation and persistence.
  PERFORM 1
  FROM public.tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF p_restrict_same_club IS TRUE
    AND p_matches IS NOT NULL
    AND jsonb_typeof(p_matches) = 'array'
  THEN
    WITH accepted_applications AS (
      SELECT a.id, a.club_id, a.club_name, a.team_name
      FROM public.applications a
      WHERE a.tournament_id = p_tournament_id
        AND a.status = 'accepted'::public.application_status
    ), canonical_clubs AS (
      -- Effective identity from authoritative DB columns only: the stored
      -- club_id and a conservative name key. Never from client input.
      SELECT
        a.id::text AS participant_id,
        a.club_id::text AS club_id,
        public.cl_club_name_key(COALESCE(a.club_name, a.team_name)) AS name_key
      FROM accepted_applications a
      UNION ALL
      SELECT
        e.id::text AS participant_id,
        e.club_id::text AS club_id,
        public.cl_club_name_key(e.name) AS name_key
      FROM public.tournament_external_teams e
      WHERE e.tournament_id = p_tournament_id
        AND e.participation_status = 'confirmed'
        AND e.external_active IS TRUE
        AND NOT EXISTS (
          SELECT 1
          FROM accepted_applications a
          WHERE a.id = e.application_id
        )
    ), submitted_matches AS (
      SELECT
        COALESCE(
          NULLIF(btrim(item->>'homeApplicationId'), ''),
          NULLIF(btrim(item->>'homeExternalTeamId'), '')
        ) AS home_id,
        COALESCE(
          NULLIF(btrim(item->>'awayApplicationId'), ''),
          NULLIF(btrim(item->>'awayExternalTeamId'), '')
        ) AS away_id
      FROM jsonb_array_elements(p_matches) AS item
    )
    SELECT EXISTS (
      SELECT 1
      FROM submitted_matches submitted
      JOIN canonical_clubs home_club
        ON home_club.participant_id = submitted.home_id
      JOIN canonical_clubs away_club
        ON away_club.participant_id = submitted.away_id
      WHERE
        (home_club.club_id IS NOT NULL AND home_club.club_id = away_club.club_id)
        OR (home_club.name_key IS NOT NULL AND home_club.name_key = away_club.name_key)
    )
    INTO v_same_club_pair;

    IF v_same_club_pair THEN
      RETURN jsonb_build_object(
        'status', 'validation_error',
        'code', 'SAME_CLUB_VIOLATION',
        'error', 'Zwei Mannschaften desselben Vereins dürfen in der Ligaphase nicht gegeneinander spielen.',
        'updatedAt', p_expected_updated_at,
        'groupId', NULL,
        'matchCount', 0
      );
    END IF;
  END IF;

  RETURN public.apply_champions_league_league_phase_validated_core_v1(
    p_tournament_id,
    p_expected_updated_at,
    p_league_matches_per_team,
    p_knockout_cutoff,
    p_restrict_same_club,
    p_confirm_replace,
    p_matches
  );
END;
$function$;

COMMENT ON FUNCTION public.apply_champions_league_league_phase(
  uuid, timestamptz, integer, integer, boolean, boolean, jsonb
) IS
  'Transactional CL league-phase apply (Release 6.1 §A). Same-club mode derives '
  'each participant''s club from the stored club_id OR a canonical team/club name '
  'key (public.cl_club_name_key) and rejects a same-club pairing with '
  'SAME_CLUB_VIOLATION before any schedule mutation. A missing club_id no longer '
  'blocks. Identity is computed from DB columns only, so direct/manipulated calls '
  'cannot bypass it.';

REVOKE ALL ON FUNCTION public.apply_champions_league_league_phase(
  uuid, timestamptz, integer, integer, boolean, boolean, jsonb
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_champions_league_league_phase(
  uuid, timestamptz, integer, integer, boolean, boolean, jsonb
) TO authenticated;
