-- Release 7.1.1 Hotfix (P1) — multi-field helper access.
-- PREPARED FOR LOCAL / CI ONLY. Do NOT apply to Production without separate Owner Freigabe.
-- (Shared Preview/Production DB: applying this changes Production schema.)
-- A byte-identical prepared copy lives in
--   Release-7-1-1-Hotfix/PREPARED-20261210150000_helper_multi_field_access.sql
--
-- Model before: tournament_helper_tokens.field_id NOT NULL (one field per token);
-- sessions inherit the token; every helper RPC compared match.field_id to the
-- single field_id returned by resolve_helper_session.
--
-- Model after (this migration):
--   1) Join table public.tournament_helper_token_fields(token_id, field_id) is the
--      authoritative list of granted fields (PK token_id+field_id, both FKs
--      ON DELETE CASCADE, RLS admin-select like tokens, RPC-only writes).
--   2) Backfilled from existing tournament_helper_tokens.field_id (1 row / token).
--   3) tournament_helper_tokens.field_id stays NOT NULL = PRIMARY/default field
--      (lowest tournament_fields.sort_order among granted fields). Old clients that
--      only read field_id keep working. An AFTER INSERT trigger mirrors field_id
--      into the join table so any legacy single-field insert path stays consistent.
--   4) Unique active label index (tournament_id, field_id, label) is replaced by
--      (tournament_id, label) WHERE revoked_at IS NULL. Issuing a label that is
--      already active in the tournament rotates (revokes) the previous one.
--      PREFLIGHT: this migration FAILS CLOSED (no data is changed) if two ACTIVE
--      tokens of one tournament share a label. Check first:
--        SELECT tournament_id, label, count(*) FROM public.tournament_helper_tokens
--        WHERE revoked_at IS NULL GROUP BY 1, 2 HAVING count(*) > 1;
--   5) issue_tournament_helper_token_multi(uuid, uuid[], text, text, timestamptz) is a NEW
--      function (p_field_ids; deliberately NOT an overload: an overload makes untyped
--      positional calls of issue_tournament_helper_token ambiguous). The old
--      single-field signature stays as a wrapper (ARRAY[p_field_id]) with identical grants. Validates: >= 1 field, every
--      field belongs to the tournament. Later-added fields get NO automatic rights.
--   6) renew_tournament_helper_token copies ALL join rows to the new token.
--   7) exchange_tournament_helper_token + resolve_helper_session return
--      field_id (primary) AND field_ids (JSON uuid array of all granted fields).
--      Session expiry binding (session.expires_at = token.expires_at) is unchanged.
--   8) All helper mutation RPCs (helper_set_live_score, helper_start_match,
--      helper_pause_resume_match, helper_finish_match,
--      helper_reset_live_match_to_unplayed, helper_start_extra_time) replace the
--      equality check `match.field_id = ctx.field_id` with membership
--      `helper_ctx_allows_field(ctx, match.field_id)` (server-enforced, ctx is the
--      resolve_helper_session result). Done by patching the CURRENT function
--      definitions in place (pg_get_functiondef + replace, idempotent, fail-closed
--      if the expected line is missing) so no other behaviour of those RPCs is
--      touched. EXECUTE stays service_role-only; no anon/authenticated grants.
--
-- BC: single-field tokens behave exactly as before (join table has 1 row, field_ids
-- = [field_id]). A resolve payload without field_ids (pre-migration DB) is treated
-- by the app as [field_id]. Rows lacking join entries fall back to [field_id].
--
-- Notes / limits:
--   * Deleting the PRIMARY tournament_field cascades to the token (FK on field_id),
--     even if other granted fields remain. Re-issue the access in that case.
--   * Re-applying an older PREPARED helper RPC file (e.g. extra-time) after this
--     migration restores the single-field equality for that RPC (fail-closed);
--     re-run this file (idempotent) afterwards.
--   * No rollback file: dropping the join table would silently narrow multi-field
--     tokens to their primary field. Revoke multi-field tokens before any rollback.

-- ---------------------------------------------------------------------------
-- 1) Join table + RLS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tournament_helper_token_fields (
  token_id uuid NOT NULL REFERENCES public.tournament_helper_tokens (id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES public.tournament_fields (id) ON DELETE CASCADE,
  PRIMARY KEY (token_id, field_id)
);

CREATE INDEX IF NOT EXISTS tournament_helper_token_fields_field_idx
  ON public.tournament_helper_token_fields (field_id);

ALTER TABLE public.tournament_helper_token_fields ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tournament_helper_token_fields_admin_select
  ON public.tournament_helper_token_fields;
CREATE POLICY tournament_helper_token_fields_admin_select
  ON public.tournament_helper_token_fields
  FOR SELECT
  TO authenticated
  USING (
    public.has_rbac_permission('schedule.manage')
    OR public.has_rbac_permission('results.manage')
    OR public.has_rbac_permission('tournaments.manage')
  );

-- No INSERT/UPDATE/DELETE policies; no anon policies; no service_role table grants.
REVOKE ALL ON TABLE public.tournament_helper_token_fields FROM anon;
REVOKE ALL ON TABLE public.tournament_helper_token_fields FROM authenticated;
GRANT SELECT ON TABLE public.tournament_helper_token_fields TO authenticated;

-- A granted field must belong to the token's tournament (defence in depth).
CREATE OR REPLACE FUNCTION public.tournament_helper_token_fields_validate()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.tournament_helper_tokens t
    JOIN public.tournament_fields f ON f.tournament_id = t.tournament_id
    WHERE t.id = NEW.token_id
      AND f.id = NEW.field_id
  ) THEN
    RAISE EXCEPTION 'Field does not belong to tournament' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tournament_helper_token_fields_validate_trg
  ON public.tournament_helper_token_fields;
CREATE TRIGGER tournament_helper_token_fields_validate_trg
  BEFORE INSERT OR UPDATE ON public.tournament_helper_token_fields
  FOR EACH ROW
  EXECUTE FUNCTION public.tournament_helper_token_fields_validate();

-- Legacy / single-field inserts into tournament_helper_tokens always get their
-- primary field mirrored into the join table.
CREATE OR REPLACE FUNCTION public.tournament_helper_tokens_mirror_primary_field()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.tournament_helper_token_fields (token_id, field_id)
  VALUES (NEW.id, NEW.field_id)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tournament_helper_tokens_mirror_primary_field_trg
  ON public.tournament_helper_tokens;
CREATE TRIGGER tournament_helper_tokens_mirror_primary_field_trg
  AFTER INSERT ON public.tournament_helper_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.tournament_helper_tokens_mirror_primary_field();

-- ---------------------------------------------------------------------------
-- 2) Backfill from existing single-field tokens (no data changed elsewhere)
-- ---------------------------------------------------------------------------
INSERT INTO public.tournament_helper_token_fields (token_id, field_id)
SELECT t.id, t.field_id
FROM public.tournament_helper_tokens t
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4) Label unique per tournament among ACTIVE tokens
-- ---------------------------------------------------------------------------
DO $preflight$
DECLARE
  v_dupes integer;
BEGIN
  SELECT count(*) INTO v_dupes
  FROM (
    SELECT 1
    FROM public.tournament_helper_tokens
    WHERE revoked_at IS NULL
    GROUP BY tournament_id, label
    HAVING count(*) > 1
  ) d;

  IF v_dupes > 0 THEN
    RAISE EXCEPTION
      'helper multi-field: % active label(s) are duplicated within a tournament. Revoke or rename duplicates first (see migration header preflight query).',
      v_dupes
      USING ERRCODE = 'unique_violation';
  END IF;
END
$preflight$;

DROP INDEX IF EXISTS public.tournament_helper_tokens_active_field_label_uidx;

CREATE UNIQUE INDEX IF NOT EXISTS tournament_helper_tokens_active_label_uidx
  ON public.tournament_helper_tokens (tournament_id, label)
  WHERE revoked_at IS NULL;

-- ---------------------------------------------------------------------------
-- Field helpers
-- ---------------------------------------------------------------------------

-- Granted fields of a token, ordered by tournament_fields.sort_order. Falls back
-- to the primary field when no join rows exist (never widens access).
CREATE OR REPLACE FUNCTION public.helper_token_field_ids(p_token_id uuid, p_primary_field_id uuid)
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT array_agg(f.id ORDER BY f.sort_order, f.name, f.id)
      FROM public.tournament_helper_token_fields tf
      JOIN public.tournament_fields f ON f.id = tf.field_id
      WHERE tf.token_id = p_token_id
    ),
    ARRAY[p_primary_field_id]
  );
$$;

-- Server-side membership check used by every helper mutation RPC.
-- p_ctx = resolve_helper_session(...) result. Legacy ctx without field_ids falls
-- back to the single field_id equality.
CREATE OR REPLACE FUNCTION public.helper_ctx_allows_field(p_ctx jsonb, p_field_id uuid)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_field_id IS NULL OR p_ctx IS NULL THEN false
    WHEN jsonb_typeof(p_ctx->'field_ids') = 'array' THEN EXISTS (
      SELECT 1
      FROM jsonb_array_elements_text(p_ctx->'field_ids') AS e(value)
      WHERE e.value = p_field_id::text
    )
    ELSE COALESCE((p_ctx->>'field_id') = p_field_id::text, false)
  END;
$$;

-- ---------------------------------------------------------------------------
-- 5) Issue: new p_field_ids overload + old single-field wrapper
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.issue_tournament_helper_token_multi(
  p_tournament_id uuid,
  p_field_ids uuid[],
  p_label text,
  p_token_hash text,
  p_expires_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_ids uuid[];
  v_primary uuid;
  v_label text := btrim(p_label);
  v_valid integer;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_rbac_permission('results.manage')
    OR public.has_rbac_permission('schedule.manage')
  ) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  IF char_length(p_token_hash) <> 64 THEN
    RAISE EXCEPTION 'Invalid token hash' USING ERRCODE = '22023';
  END IF;

  IF p_expires_at <= now() THEN
    RAISE EXCEPTION 'Expiry must be in the future' USING ERRCODE = '22023';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(p_tournament_id);

  SELECT array_agg(DISTINCT x) INTO v_ids
  FROM unnest(p_field_ids) AS x
  WHERE x IS NOT NULL;

  IF v_ids IS NULL OR cardinality(v_ids) < 1 THEN
    RAISE EXCEPTION 'At least one field is required' USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO v_valid
  FROM public.tournament_fields
  WHERE id = ANY (v_ids)
    AND tournament_id = p_tournament_id;

  IF v_valid <> cardinality(v_ids) THEN
    RAISE EXCEPTION 'Field does not belong to tournament' USING ERRCODE = '22023';
  END IF;

  -- Primary / default field = lowest sort_order among the granted fields.
  SELECT id INTO v_primary
  FROM public.tournament_fields
  WHERE id = ANY (v_ids)
  ORDER BY sort_order, name, id
  LIMIT 1;

  -- Label is unique per tournament among active tokens: rotate same-label access.
  UPDATE public.tournament_helper_sessions s
  SET revoked_at = now()
  FROM public.tournament_helper_tokens t
  WHERE s.token_id = t.id
    AND t.tournament_id = p_tournament_id
    AND t.label = v_label
    AND t.revoked_at IS NULL
    AND s.revoked_at IS NULL;

  UPDATE public.tournament_helper_tokens
  SET revoked_at = now(), updated_at = now()
  WHERE tournament_id = p_tournament_id
    AND label = v_label
    AND revoked_at IS NULL;

  INSERT INTO public.tournament_helper_tokens (
    tournament_id, field_id, label, token_hash, expires_at, created_by
  ) VALUES (
    p_tournament_id, v_primary, v_label, p_token_hash, p_expires_at, auth.uid()
  )
  RETURNING id INTO v_id;

  -- Primary row is mirrored by trigger; add the full granted set (idempotent).
  INSERT INTO public.tournament_helper_token_fields (token_id, field_id)
  SELECT v_id, x FROM unnest(v_ids) AS x
  ON CONFLICT DO NOTHING;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, actor_user_id, helper_token_id, action, entity_type, entity_id, payload
  ) VALUES (
    p_tournament_id, 'admin', auth.uid(), v_id, 'helper_token_issue', 'helper_token', v_id,
    jsonb_build_object(
      'field_id', v_primary,
      'field_ids', to_jsonb(public.helper_token_field_ids(v_id, v_primary)),
      'label', v_label,
      'expires_at', p_expires_at
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'token_id', v_id,
    'field_id', v_primary,
    'field_ids', to_jsonb(public.helper_token_field_ids(v_id, v_primary)),
    'label', v_label,
    'expires_at', p_expires_at
  );
END;
$$;

-- Old single-field signature kept for backward compatibility (wrapper).
CREATE OR REPLACE FUNCTION public.issue_tournament_helper_token(
  p_tournament_id uuid,
  p_field_id uuid,
  p_label text,
  p_token_hash text,
  p_expires_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_field_id IS NULL THEN
    RAISE EXCEPTION 'Field does not belong to tournament' USING ERRCODE = '22023';
  END IF;

  RETURN public.issue_tournament_helper_token_multi(
    p_tournament_id,
    ARRAY[p_field_id]::uuid[],
    p_label,
    p_token_hash,
    p_expires_at
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 6) Renew: copy ALL granted fields to the replacement token
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.renew_tournament_helper_token(
  p_token_id uuid,
  p_new_token_hash text,
  p_expires_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old public.tournament_helper_tokens%ROWTYPE;
  v_new_id uuid;
  v_field_ids uuid[];
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_rbac_permission('results.manage')
    OR public.has_rbac_permission('schedule.manage')
  ) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  IF char_length(p_new_token_hash) <> 64 THEN
    RAISE EXCEPTION 'Invalid token hash' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_old
  FROM public.tournament_helper_tokens
  WHERE id = p_token_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Token not found' USING ERRCODE = 'P0002';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_old.tournament_id);

  v_field_ids := public.helper_token_field_ids(v_old.id, v_old.field_id);

  -- Rotate: revoke old (and its sessions) plus any other active token that holds
  -- the same label (label is unique per tournament), then issue the replacement.
  UPDATE public.tournament_helper_sessions s
  SET revoked_at = now()
  FROM public.tournament_helper_tokens t
  WHERE s.token_id = t.id
    AND t.tournament_id = v_old.tournament_id
    AND (t.id = p_token_id OR (t.label = v_old.label AND t.revoked_at IS NULL))
    AND s.revoked_at IS NULL;

  UPDATE public.tournament_helper_tokens
  SET revoked_at = now(), updated_at = now()
  WHERE tournament_id = v_old.tournament_id
    AND revoked_at IS NULL
    AND (id = p_token_id OR label = v_old.label);

  INSERT INTO public.tournament_helper_tokens (
    tournament_id, field_id, label, token_hash, expires_at, created_by
  ) VALUES (
    v_old.tournament_id, v_old.field_id, v_old.label, p_new_token_hash, p_expires_at, auth.uid()
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.tournament_helper_token_fields (token_id, field_id)
  SELECT v_new_id, x FROM unnest(v_field_ids) AS x
  ON CONFLICT DO NOTHING;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, actor_user_id, helper_token_id, action, entity_type, entity_id, payload
  ) VALUES (
    v_old.tournament_id, 'admin', auth.uid(), v_new_id, 'helper_token_renew', 'helper_token', v_new_id,
    jsonb_build_object(
      'previous_token_id', p_token_id,
      'field_id', v_old.field_id,
      'field_ids', to_jsonb(v_field_ids),
      'expires_at', p_expires_at
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'token_id', v_new_id,
    'previous_token_id', p_token_id,
    'field_id', v_old.field_id,
    'field_ids', to_jsonb(public.helper_token_field_ids(v_new_id, v_old.field_id)),
    'label', v_old.label,
    'expires_at', p_expires_at
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 7) Exchange + resolve return field_id (primary) AND field_ids (array)
--    (session-bind behaviour from 20261208190000 is preserved verbatim)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.exchange_tournament_helper_token(
  p_token_hash text,
  p_session_hash text,
  p_session_ttl_seconds integer DEFAULT 43200
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token public.tournament_helper_tokens%ROWTYPE;
  v_session_id uuid;
  v_expires timestamptz;
  v_tournament_status public.tournament_status;
  v_field_ids uuid[];
BEGIN
  IF char_length(p_token_hash) <> 64 OR char_length(p_session_hash) <> 64 THEN
    RAISE EXCEPTION 'Invalid hash' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_token
  FROM public.tournament_helper_tokens
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND
    OR v_token.revoked_at IS NOT NULL
    OR v_token.expires_at <= now()
  THEN
    RAISE EXCEPTION 'Token invalid' USING ERRCODE = '42501';
  END IF;

  SELECT status INTO v_tournament_status
  FROM public.tournaments
  WHERE id = v_token.tournament_id;

  IF v_tournament_status = 'completed'::public.tournament_status THEN
    RAISE EXCEPTION 'Tournament locked' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_token.tournament_id);

  -- Authoritative window = absolute token.expires_at (admin-chosen).
  -- p_session_ttl_seconds is ignored for expiry binding (kept for signature compat).
  -- Reopen / idle / re-exchange never extends past this instant.
  v_expires := v_token.expires_at;

  v_field_ids := public.helper_token_field_ids(v_token.id, v_token.field_id);

  INSERT INTO public.tournament_helper_sessions (token_id, session_hash, expires_at)
  VALUES (v_token.id, p_session_hash, v_expires)
  RETURNING id INTO v_session_id;

  UPDATE public.tournament_helper_tokens
  SET last_used_at = now(), updated_at = now()
  WHERE id = v_token.id;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, helper_token_id, action, entity_type, entity_id, payload
  ) VALUES (
    v_token.tournament_id, 'helper', v_token.id, 'helper_session_exchange', 'helper_session', v_session_id,
    jsonb_build_object(
      'field_id', v_token.field_id,
      'field_ids', to_jsonb(v_field_ids),
      'token_expires_at', v_token.expires_at
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'session_id', v_session_id,
    'tournament_id', v_token.tournament_id,
    'field_id', v_token.field_id,
    'field_ids', to_jsonb(v_field_ids),
    'token_id', v_token.id,
    'expires_at', v_expires,
    'token_expires_at', v_token.expires_at,
    'token_created_at', v_token.created_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_helper_session(p_session_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.tournament_helper_sessions%ROWTYPE;
  v_token public.tournament_helper_tokens%ROWTYPE;
  v_tournament_status public.tournament_status;
BEGIN
  IF char_length(COALESCE(p_session_hash, '')) <> 64 THEN
    RAISE EXCEPTION 'Invalid session' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_session
  FROM public.tournament_helper_sessions
  WHERE session_hash = p_session_hash;

  IF NOT FOUND
    OR v_session.revoked_at IS NOT NULL
    OR v_session.expires_at <= now()
  THEN
    RAISE EXCEPTION 'Session invalid' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_token
  FROM public.tournament_helper_tokens
  WHERE id = v_session.token_id;

  IF NOT FOUND
    OR v_token.revoked_at IS NOT NULL
    OR v_token.expires_at <= now()
  THEN
    RAISE EXCEPTION 'Token invalid' USING ERRCODE = '42501';
  END IF;

  SELECT status INTO v_tournament_status
  FROM public.tournaments
  WHERE id = v_token.tournament_id;

  IF v_tournament_status = 'completed'::public.tournament_status THEN
    RAISE EXCEPTION 'Tournament locked' USING ERRCODE = 'check_violation';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.tournaments
    WHERE id = v_token.tournament_id AND lifecycle_state = 'completed'
  ) THEN
    RAISE EXCEPTION 'Tournament locked' USING ERRCODE = 'check_violation';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'session_id', v_session.id,
    'token_id', v_token.id,
    'tournament_id', v_token.tournament_id,
    'field_id', v_token.field_id,
    'field_ids', to_jsonb(public.helper_token_field_ids(v_token.id, v_token.field_id)),
    'expires_at', LEAST(v_session.expires_at, v_token.expires_at),
    'token_expires_at', v_token.expires_at,
    'token_created_at', v_token.created_at
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 8) Mutation RPCs: field equality -> membership in granted field_ids
--    Patches the CURRENT definition of each RPC in place. Idempotent (skips if
--    already patched); fails closed if the expected equality line is not found.
-- ---------------------------------------------------------------------------
DO $patch$
DECLARE
  v_sig text;
  v_oid regprocedure;
  v_def text;
  v_new text;
  v_old constant text :=
    'OR v_match.field_id::text IS DISTINCT FROM (v_ctx->>''field_id'')';
  v_repl constant text :=
    'OR NOT public.helper_ctx_allows_field(v_ctx, v_match.field_id)';
BEGIN
  FOREACH v_sig IN ARRAY ARRAY[
    'helper_set_live_score(text,uuid,integer,integer,integer,integer,integer)',
    'helper_start_match(text,uuid,integer)',
    'helper_pause_resume_match(text,uuid,integer,boolean)',
    'helper_finish_match(text,uuid,integer,integer,integer,text,integer,integer)',
    'helper_reset_live_match_to_unplayed(text,uuid,integer)',
    'helper_start_extra_time(text,uuid,integer)'
  ]
  LOOP
    v_oid := to_regprocedure('public.' || v_sig);
    IF v_oid IS NULL THEN
      RAISE EXCEPTION 'helper multi-field: function public.% not found', v_sig;
    END IF;

    v_def := pg_get_functiondef(v_oid);

    IF position('helper_ctx_allows_field' IN v_def) > 0 THEN
      CONTINUE;
    END IF;

    v_new := replace(v_def, v_old, v_repl);

    IF v_new = v_def THEN
      RAISE EXCEPTION 'helper multi-field: field-scope equality not found in public.%', v_sig;
    END IF;

    IF position('v_ctx->>''field_id''' IN v_new) > 0 THEN
      RAISE EXCEPTION 'helper multi-field: public.% still compares ctx field_id by equality', v_sig;
    END IF;

    EXECUTE v_new;
  END LOOP;
END
$patch$;

-- ---------------------------------------------------------------------------
-- Grants (service_role-only helper path; no anon; admin RPCs RBAC-checked inside)
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.tournament_helper_token_fields_validate() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.tournament_helper_tokens_mirror_primary_field() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.helper_token_field_ids(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.helper_token_field_ids(uuid, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.helper_token_field_ids(uuid, uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.helper_token_field_ids(uuid, uuid) TO service_role;

REVOKE ALL ON FUNCTION public.helper_ctx_allows_field(jsonb, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.helper_ctx_allows_field(jsonb, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.helper_ctx_allows_field(jsonb, uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.helper_ctx_allows_field(jsonb, uuid) TO service_role;

REVOKE ALL ON FUNCTION public.issue_tournament_helper_token_multi(uuid, uuid[], text, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.issue_tournament_helper_token_multi(uuid, uuid[], text, text, timestamptz) FROM anon;
GRANT EXECUTE ON FUNCTION public.issue_tournament_helper_token_multi(uuid, uuid[], text, text, timestamptz) TO authenticated;

REVOKE ALL ON FUNCTION public.issue_tournament_helper_token(uuid, uuid, text, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.issue_tournament_helper_token(uuid, uuid, text, text, timestamptz) FROM anon;
GRANT EXECUTE ON FUNCTION public.issue_tournament_helper_token(uuid, uuid, text, text, timestamptz) TO authenticated;

REVOKE ALL ON FUNCTION public.renew_tournament_helper_token(uuid, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.renew_tournament_helper_token(uuid, text, timestamptz) FROM anon;
GRANT EXECUTE ON FUNCTION public.renew_tournament_helper_token(uuid, text, timestamptz) TO authenticated;

REVOKE ALL ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) FROM anon;
REVOKE ALL ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) TO service_role;

REVOKE ALL ON FUNCTION public.resolve_helper_session(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.resolve_helper_session(text) FROM anon;
REVOKE ALL ON FUNCTION public.resolve_helper_session(text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_helper_session(text) TO service_role;

COMMENT ON TABLE public.tournament_helper_token_fields IS
  'R7.1.1 P1: fields granted to a helper token (multi-field access). tournament_helper_tokens.field_id = primary/default field.';

COMMENT ON FUNCTION public.helper_ctx_allows_field(jsonb, uuid) IS
  'R7.1.1 P1: membership of a match field in resolve_helper_session().field_ids (server-enforced field scope).';

COMMENT ON FUNCTION public.issue_tournament_helper_token_multi(uuid, uuid[], text, text, timestamptz) IS
  'R7.1.1 P1: issue helper token for >= 1 fields of the tournament; primary field = lowest sort_order; label unique per tournament among active tokens.';

COMMENT ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) IS
  'R7.1.1 P1: reusable helper token exchange; session.expires_at bound to token.expires_at; returns field_id (primary) + field_ids; service_role only; no table grants.';

COMMENT ON FUNCTION public.resolve_helper_session(text) IS
  'R7.1.1 P1: resolve helper session; returns field_id (primary) + field_ids and token window; service_role only; no table grants.';
