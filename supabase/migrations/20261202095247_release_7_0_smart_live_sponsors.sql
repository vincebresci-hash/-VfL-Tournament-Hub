-- Release 7.0: Smart Live, QR & Sponsors
-- Additive and backward-compatible. Existing partner assignments remain normal
-- partners and existing public tournament routes keep their visibility model.

ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS live_published_at timestamptz NULL;

COMMENT ON COLUMN public.tournaments.live_published_at IS
  'Explicit Release-7.0 publish gate for /live/{id}, QR codes and public live exports. NULL means draft.';

CREATE INDEX IF NOT EXISTS tournaments_live_published_idx
  ON public.tournaments (live_published_at, date, id)
  WHERE live_published_at IS NOT NULL AND archived_at IS NULL;

ALTER TABLE public.partners
  ADD COLUMN IF NOT EXISTS description text NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'partners_description_length_check'
      AND conrelid = 'public.partners'::regclass
  ) THEN
    ALTER TABLE public.partners
      ADD CONSTRAINT partners_description_length_check
      CHECK (description IS NULL OR length(description) <= 2000);
  END IF;
END $$;

ALTER TABLE public.tournament_partners
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'partner',
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS show_live boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_public boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_pdf boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_poster boolean NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tournament_partners_role_check'
      AND conrelid = 'public.tournament_partners'::regclass
  ) THEN
    ALTER TABLE public.tournament_partners
      ADD CONSTRAINT tournament_partners_role_check
      CHECK (role IN ('main', 'partner'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tournament_partners_sort_order_check'
      AND conrelid = 'public.tournament_partners'::regclass
  ) THEN
    ALTER TABLE public.tournament_partners
      ADD CONSTRAINT tournament_partners_sort_order_check
      CHECK (sort_order BETWEEN 0 AND 9999);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS tournament_partners_one_main_sponsor_idx
  ON public.tournament_partners (tournament_id)
  WHERE role = 'main';

CREATE INDEX IF NOT EXISTS tournament_partners_display_order_idx
  ON public.tournament_partners (tournament_id, role, sort_order, partner_id);

COMMENT ON TABLE public.tournament_partners IS
  'Tournament-local sponsor role, order and output visibility. Existing rows default to role=partner.';

-- Atomic replacement of the extended tournament sponsor configuration. The
-- legacy UUID[] RPC remains available for older clients.
CREATE OR REPLACE FUNCTION public.set_tournament_sponsor_assignments(
  p_tournament_id uuid,
  p_assignments jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tournament_id uuid;
  v_assignments jsonb := coalesce(p_assignments, '[]'::jsonb);
  v_existing uuid[];
  v_result jsonb;
BEGIN
  IF NOT public.has_rbac_permission('tournaments.manage') THEN
    RAISE EXCEPTION 'Nicht autorisiert.';
  END IF;

  IF p_tournament_id IS NULL THEN
    RAISE EXCEPTION 'Turnier fehlt.';
  END IF;

  IF jsonb_typeof(v_assignments) <> 'array' THEN
    RAISE EXCEPTION 'Ungültige Sponsor-Zuordnung.';
  END IF;

  SELECT t.id INTO v_tournament_id
  FROM public.tournaments AS t
  WHERE t.id = p_tournament_id
  FOR UPDATE;

  IF v_tournament_id IS NULL THEN
    RAISE EXCEPTION 'Turnier nicht gefunden.';
  END IF;

  CREATE TEMP TABLE tmp_sponsor_assignments (
    partner_id uuid PRIMARY KEY,
    role text NOT NULL,
    sort_order integer NOT NULL,
    show_live boolean NOT NULL,
    show_public boolean NOT NULL,
    show_pdf boolean NOT NULL,
    show_poster boolean NOT NULL
  ) ON COMMIT DROP;

  BEGIN
    INSERT INTO tmp_sponsor_assignments (
      partner_id, role, sort_order, show_live, show_public, show_pdf, show_poster
    )
    SELECT
      x.partner_id,
      coalesce(x.role, 'partner'),
      coalesce(x.sort_order, 0),
      coalesce(x.show_live, true),
      coalesce(x.show_public, true),
      coalesce(x.show_pdf, true),
      coalesce(x.show_poster, true)
    FROM jsonb_to_recordset(v_assignments) AS x(
      partner_id uuid,
      role text,
      sort_order integer,
      show_live boolean,
      show_public boolean,
      show_pdf boolean,
      show_poster boolean
    );
  EXCEPTION
    WHEN invalid_text_representation OR unique_violation OR not_null_violation THEN
      RAISE EXCEPTION 'Ungültige Sponsor-Zuordnung.';
  END;

  IF (SELECT count(*) FROM tmp_sponsor_assignments) <> jsonb_array_length(v_assignments) THEN
    RAISE EXCEPTION 'Ungültige Sponsor-Zuordnung.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM tmp_sponsor_assignments
    WHERE role NOT IN ('main', 'partner') OR sort_order NOT BETWEEN 0 AND 9999
  ) THEN
    RAISE EXCEPTION 'Ungültige Sponsor-Zuordnung.';
  END IF;

  IF (SELECT count(*) FROM tmp_sponsor_assignments WHERE role = 'main') > 1 THEN
    RAISE EXCEPTION 'Es ist nur ein Hauptsponsor erlaubt.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM tmp_sponsor_assignments AS submitted
    LEFT JOIN public.partners AS p ON p.id = submitted.partner_id
    WHERE p.id IS NULL
  ) THEN
    RAISE EXCEPTION 'Ungültiger Partner.';
  END IF;

  SELECT coalesce(array_agg(tp.partner_id), ARRAY[]::uuid[])
  INTO v_existing
  FROM public.tournament_partners AS tp
  WHERE tp.tournament_id = p_tournament_id;

  IF EXISTS (
    SELECT 1
    FROM tmp_sponsor_assignments AS submitted
    JOIN public.partners AS p ON p.id = submitted.partner_id
    WHERE p.is_active = false
      AND NOT (submitted.partner_id = ANY (v_existing))
  ) THEN
    RAISE EXCEPTION 'Inaktive Partner können nicht neu zugeordnet werden.';
  END IF;

  DELETE FROM public.tournament_partners AS tp
  WHERE tp.tournament_id = p_tournament_id
    AND NOT EXISTS (
      SELECT 1 FROM tmp_sponsor_assignments AS submitted
      WHERE submitted.partner_id = tp.partner_id
    );

  INSERT INTO public.tournament_partners (
    tournament_id, partner_id, role, sort_order,
    show_live, show_public, show_pdf, show_poster
  )
  SELECT
    p_tournament_id, submitted.partner_id, submitted.role, submitted.sort_order,
    submitted.show_live, submitted.show_public, submitted.show_pdf, submitted.show_poster
  FROM tmp_sponsor_assignments AS submitted
  ON CONFLICT (tournament_id, partner_id) DO UPDATE SET
    role = EXCLUDED.role,
    sort_order = EXCLUDED.sort_order,
    show_live = EXCLUDED.show_live,
    show_public = EXCLUDED.show_public,
    show_pdf = EXCLUDED.show_pdf,
    show_poster = EXCLUDED.show_poster;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'partnerId', tp.partner_id,
        'role', tp.role,
        'sortOrder', tp.sort_order,
        'showLive', tp.show_live,
        'showPublic', tp.show_public,
        'showPdf', tp.show_pdf,
        'showPoster', tp.show_poster
      ) ORDER BY (tp.role = 'main') DESC, tp.sort_order, tp.partner_id
    ),
    '[]'::jsonb
  ) INTO v_result
  FROM public.tournament_partners AS tp
  WHERE tp.tournament_id = p_tournament_id;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.set_tournament_sponsor_assignments(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_tournament_sponsor_assignments(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_tournament_sponsor_assignments(uuid, jsonb) TO authenticated;

COMMENT ON FUNCTION public.set_tournament_sponsor_assignments(uuid, jsonb) IS
  'Release 7.0 atomic sponsor replace-set. Requires tournaments.manage and enforces one main sponsor.';

-- Postgres Changes powers the live refresh. Do not modify Supabase-owned
-- realtime schema objects; publication membership is the supported mechanism.
-- The `supabase_realtime` publication is Supabase-managed and only exists in a
-- Supabase environment. In a plain PostgreSQL target (disposable contract
-- harness, bare self-host) it is absent, so guard on its existence and skip
-- membership there — the migration must stay portable and idempotent.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE NOTICE 'Publication supabase_realtime not present (non-Supabase target); skipping realtime membership.';
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'tournament_matches'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tournament_matches;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'tournaments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tournaments;
  END IF;
END $$;
