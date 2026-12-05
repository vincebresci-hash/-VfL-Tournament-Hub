-- Release 7.1 Phase E: Live messages with audience isolation.
-- Additive only. Apply locally / in CI only; NOT applied to production without Freigabe.
--
-- Audience model:
--   public   -> visible on the public live page (anon SELECT, strictly filtered)
--   helpers  -> visible to every helper session (server-side, service role, never anon)
--   fields   -> visible to the helper session of exactly one field (field_id required)
--
-- Anonymous clients can ONLY read rows that are public + published + not
-- withdrawn + already due + not expired. Admin management requires
-- schedule.manage OR tournaments.manage.

CREATE TABLE IF NOT EXISTS public.tournament_live_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments (id) ON DELETE CASCADE,
  category text NOT NULL,
  audience text NOT NULL DEFAULT 'public',
  field_id uuid NULL REFERENCES public.tournament_fields (id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  pinned boolean NOT NULL DEFAULT false,
  publish_at timestamptz NULL,
  expires_at timestamptz NULL,
  withdrawn_at timestamptz NULL,
  -- Optional surface flags (Arena 7.2 preparation; no TV mode UI in 7.1).
  surface_live boolean NOT NULL DEFAULT true,
  surface_arena boolean NOT NULL DEFAULT false,
  created_by uuid NULL REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_by uuid NULL REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tournament_live_messages_category_check
    CHECK (category IN ('delay', 'info', 'emergency', 'helper', 'system')),
  CONSTRAINT tournament_live_messages_audience_check
    CHECK (audience IN ('public', 'helpers', 'fields')),
  CONSTRAINT tournament_live_messages_status_check
    CHECK (status IN ('draft', 'published', 'withdrawn')),
  -- field_id is required for audience=fields and forbidden otherwise.
  CONSTRAINT tournament_live_messages_field_scope_check
    CHECK ((audience = 'fields') = (field_id IS NOT NULL)),
  -- withdrawn_at is set exactly when status=withdrawn.
  CONSTRAINT tournament_live_messages_withdrawn_check
    CHECK ((status = 'withdrawn') = (withdrawn_at IS NOT NULL)),
  CONSTRAINT tournament_live_messages_title_len
    CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  CONSTRAINT tournament_live_messages_body_len
    CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  CONSTRAINT tournament_live_messages_window_check
    CHECK (publish_at IS NULL OR expires_at IS NULL OR expires_at > publish_at)
);

COMMENT ON TABLE public.tournament_live_messages IS
  'Release 7.1E live messages. Anon sees only public+published+not withdrawn+due+not expired rows; helper/field audiences are server-side only.';

CREATE INDEX IF NOT EXISTS tournament_live_messages_list_idx
  ON public.tournament_live_messages (tournament_id, status, audience, pinned DESC, publish_at DESC);

CREATE INDEX IF NOT EXISTS tournament_live_messages_field_idx
  ON public.tournament_live_messages (tournament_id, field_id)
  WHERE field_id IS NOT NULL;

DROP TRIGGER IF EXISTS set_tournament_live_messages_updated_at ON public.tournament_live_messages;
CREATE TRIGGER set_tournament_live_messages_updated_at
  BEFORE UPDATE ON public.tournament_live_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- A field-scoped message must target a field of the SAME tournament.
CREATE OR REPLACE FUNCTION public.tournament_live_messages_check_field()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.field_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.tournament_fields AS f
    WHERE f.id = NEW.field_id
      AND f.tournament_id = NEW.tournament_id
  ) THEN
    RAISE EXCEPTION 'Das Feld gehört nicht zu diesem Turnier.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tournament_live_messages_check_field_trg ON public.tournament_live_messages;
CREATE TRIGGER tournament_live_messages_check_field_trg
  BEFORE INSERT OR UPDATE OF tournament_id, field_id ON public.tournament_live_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.tournament_live_messages_check_field();

ALTER TABLE public.tournament_live_messages ENABLE ROW LEVEL SECURITY;

-- Public (anon + signed-in visitors): strictly public, published, due, unexpired.
DROP POLICY IF EXISTS tournament_live_messages_public_select ON public.tournament_live_messages;
CREATE POLICY tournament_live_messages_public_select
  ON public.tournament_live_messages
  FOR SELECT
  TO anon, authenticated
  USING (
    audience = 'public'
    AND status = 'published'
    AND withdrawn_at IS NULL
    AND (publish_at IS NULL OR publish_at <= now())
    AND (expires_at IS NULL OR expires_at > now())
  );

-- Admin management (all audiences, all statuses).
DROP POLICY IF EXISTS tournament_live_messages_admin_manage ON public.tournament_live_messages;
CREATE POLICY tournament_live_messages_admin_manage
  ON public.tournament_live_messages
  FOR ALL
  TO authenticated
  USING (
    public.has_rbac_permission('schedule.manage')
    OR public.has_rbac_permission('tournaments.manage')
  )
  WITH CHECK (
    public.has_rbac_permission('schedule.manage')
    OR public.has_rbac_permission('tournaments.manage')
  );

REVOKE ALL ON TABLE public.tournament_live_messages FROM PUBLIC;
REVOKE ALL ON TABLE public.tournament_live_messages FROM anon;
GRANT SELECT ON TABLE public.tournament_live_messages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tournament_live_messages TO authenticated;

-- Postgres Changes powers live refresh (RLS applies to realtime, so anon never
-- receives helper/field/draft rows). The `supabase_realtime` publication only
-- exists in a Supabase environment; skip on plain PostgreSQL targets.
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
      AND tablename = 'tournament_live_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tournament_live_messages;
  END IF;
END $$;
