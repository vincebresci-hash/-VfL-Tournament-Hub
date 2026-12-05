-- Release 7.1B — field-scoped helper tokens (hash-only) + sessions.
-- Local/CI apply only; production requires Freigabe.
-- No plaintext tokens stored. No anon write grants on match tables.

CREATE TABLE IF NOT EXISTS public.tournament_helper_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments (id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES public.tournament_fields (id) ON DELETE CASCADE,
  label text NOT NULL,
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tournament_helper_tokens_label_len
    CHECK (char_length(btrim(label)) BETWEEN 1 AND 80),
  CONSTRAINT tournament_helper_tokens_token_hash_len
    CHECK (char_length(token_hash) = 64)
);

CREATE UNIQUE INDEX IF NOT EXISTS tournament_helper_tokens_token_hash_uidx
  ON public.tournament_helper_tokens (token_hash);

CREATE UNIQUE INDEX IF NOT EXISTS tournament_helper_tokens_active_field_label_uidx
  ON public.tournament_helper_tokens (tournament_id, field_id, label)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS tournament_helper_tokens_tournament_active_idx
  ON public.tournament_helper_tokens (tournament_id)
  WHERE revoked_at IS NULL;

DROP TRIGGER IF EXISTS set_tournament_helper_tokens_updated_at ON public.tournament_helper_tokens;
CREATE TRIGGER set_tournament_helper_tokens_updated_at
  BEFORE UPDATE ON public.tournament_helper_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.tournament_helper_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_id uuid NOT NULL REFERENCES public.tournament_helper_tokens (id) ON DELETE CASCADE,
  session_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tournament_helper_sessions_session_hash_len
    CHECK (char_length(session_hash) = 64)
);

CREATE UNIQUE INDEX IF NOT EXISTS tournament_helper_sessions_session_hash_uidx
  ON public.tournament_helper_sessions (session_hash);

CREATE INDEX IF NOT EXISTS tournament_helper_sessions_token_idx
  ON public.tournament_helper_sessions (token_id)
  WHERE revoked_at IS NULL;

ALTER TABLE public.tournament_helper_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_helper_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tournament_helper_tokens_admin_select ON public.tournament_helper_tokens;
CREATE POLICY tournament_helper_tokens_admin_select
  ON public.tournament_helper_tokens
  FOR SELECT
  TO authenticated
  USING (
    public.has_rbac_permission('schedule.manage')
    OR public.has_rbac_permission('results.manage')
    OR public.has_rbac_permission('tournaments.manage')
  );

-- No INSERT/UPDATE/DELETE policies for authenticated — mutations via SECURITY DEFINER RPCs only.
-- No anon policies — tokens never readable publicly.

DROP POLICY IF EXISTS tournament_helper_sessions_admin_select ON public.tournament_helper_sessions;
CREATE POLICY tournament_helper_sessions_admin_select
  ON public.tournament_helper_sessions
  FOR SELECT
  TO authenticated
  USING (
    public.has_rbac_permission('schedule.manage')
    OR public.has_rbac_permission('results.manage')
  );

REVOKE ALL ON TABLE public.tournament_helper_tokens FROM anon;
REVOKE ALL ON TABLE public.tournament_helper_sessions FROM anon;
GRANT SELECT ON TABLE public.tournament_helper_tokens TO authenticated;
GRANT SELECT ON TABLE public.tournament_helper_sessions TO authenticated;

CREATE OR REPLACE FUNCTION public.assert_tournament_editable_for_control(p_tournament_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status public.tournament_status;
  v_lifecycle text;
BEGIN
  SELECT status, lifecycle_state INTO v_status, v_lifecycle
  FROM public.tournaments
  WHERE id = p_tournament_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tournament not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_status = 'completed'::public.tournament_status
    OR v_lifecycle = 'completed'
  THEN
    RAISE EXCEPTION
      'Das Turnier ist abgeschlossen. Steuerung ist gesperrt.'
      USING ERRCODE = 'check_violation';
  END IF;
END;
$$;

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
DECLARE
  v_id uuid;
  v_field_tournament uuid;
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

  SELECT tournament_id INTO v_field_tournament
  FROM public.tournament_fields
  WHERE id = p_field_id;

  IF v_field_tournament IS DISTINCT FROM p_tournament_id THEN
    RAISE EXCEPTION 'Field does not belong to tournament' USING ERRCODE = '22023';
  END IF;

  -- Revoke any active token with same label on this field (rotate semantics).
  UPDATE public.tournament_helper_tokens
  SET revoked_at = now(), updated_at = now()
  WHERE tournament_id = p_tournament_id
    AND field_id = p_field_id
    AND label = btrim(p_label)
    AND revoked_at IS NULL;

  INSERT INTO public.tournament_helper_tokens (
    tournament_id, field_id, label, token_hash, expires_at, created_by
  ) VALUES (
    p_tournament_id, p_field_id, btrim(p_label), p_token_hash, p_expires_at, auth.uid()
  )
  RETURNING id INTO v_id;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, actor_user_id, helper_token_id, action, entity_type, entity_id, payload
  ) VALUES (
    p_tournament_id, 'admin', auth.uid(), v_id, 'helper_token_issue', 'helper_token', v_id,
    jsonb_build_object('field_id', p_field_id, 'label', btrim(p_label), 'expires_at', p_expires_at)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'token_id', v_id,
    'field_id', p_field_id,
    'label', btrim(p_label),
    'expires_at', p_expires_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_tournament_helper_token(p_token_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.tournament_helper_tokens%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_rbac_permission('results.manage')
    OR public.has_rbac_permission('schedule.manage')
  ) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row
  FROM public.tournament_helper_tokens
  WHERE id = p_token_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Token not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_row.revoked_at IS NULL THEN
    UPDATE public.tournament_helper_tokens
    SET revoked_at = now(), updated_at = now()
    WHERE id = p_token_id;

    UPDATE public.tournament_helper_sessions
    SET revoked_at = now()
    WHERE token_id = p_token_id
      AND revoked_at IS NULL;
  END IF;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, actor_user_id, helper_token_id, action, entity_type, entity_id, payload
  ) VALUES (
    v_row.tournament_id, 'admin', auth.uid(), p_token_id, 'helper_token_revoke', 'helper_token', p_token_id,
    jsonb_build_object('field_id', v_row.field_id)
  );

  RETURN jsonb_build_object('ok', true, 'token_id', p_token_id, 'revoked', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_all_tournament_helper_tokens(p_tournament_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_rbac_permission('results.manage')
    OR public.has_rbac_permission('schedule.manage')
  ) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;

  UPDATE public.tournament_helper_tokens
  SET revoked_at = now(), updated_at = now()
  WHERE tournament_id = p_tournament_id
    AND revoked_at IS NULL;

  GET DIAGNOSTICS v_count = ROW_COUNT;

  UPDATE public.tournament_helper_sessions s
  SET revoked_at = now()
  FROM public.tournament_helper_tokens t
  WHERE s.token_id = t.id
    AND t.tournament_id = p_tournament_id
    AND s.revoked_at IS NULL;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, actor_user_id, action, entity_type, entity_id, payload
  ) VALUES (
    p_tournament_id, 'admin', auth.uid(), 'helper_token_disable_all', 'tournament', p_tournament_id,
    jsonb_build_object('revoked_tokens', v_count)
  );

  RETURN jsonb_build_object('ok', true, 'revoked_tokens', v_count);
END;
$$;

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

  -- Rotate: revoke old (and its sessions), issue replacement with same label/field.
  UPDATE public.tournament_helper_tokens
  SET revoked_at = now(), updated_at = now()
  WHERE id = p_token_id
    AND revoked_at IS NULL;

  UPDATE public.tournament_helper_sessions
  SET revoked_at = now()
  WHERE token_id = p_token_id
    AND revoked_at IS NULL;

  INSERT INTO public.tournament_helper_tokens (
    tournament_id, field_id, label, token_hash, expires_at, created_by
  ) VALUES (
    v_old.tournament_id, v_old.field_id, v_old.label, p_new_token_hash, p_expires_at, auth.uid()
  )
  RETURNING id INTO v_new_id;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, actor_user_id, helper_token_id, action, entity_type, entity_id, payload
  ) VALUES (
    v_old.tournament_id, 'admin', auth.uid(), v_new_id, 'helper_token_renew', 'helper_token', v_new_id,
    jsonb_build_object('previous_token_id', p_token_id, 'field_id', v_old.field_id, 'expires_at', p_expires_at)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'token_id', v_new_id,
    'previous_token_id', p_token_id,
    'field_id', v_old.field_id,
    'label', v_old.label,
    'expires_at', p_expires_at
  );
END;
$$;

-- Exchange + helper match mutations are invoked via service_role from Next.js
-- after cookie/session checks (no table grants to anon).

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

  v_expires := now() + make_interval(secs => GREATEST(300, LEAST(COALESCE(p_session_ttl_seconds, 43200), 86400)));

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
    jsonb_build_object('field_id', v_token.field_id)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'session_id', v_session_id,
    'tournament_id', v_token.tournament_id,
    'field_id', v_token.field_id,
    'token_id', v_token.id,
    'expires_at', v_expires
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

  -- resolve is read-path; do not take FOR UPDATE lock here, but reject completed lifecycle.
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
    'expires_at', v_session.expires_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.helper_set_live_score(
  p_session_hash text,
  p_match_id uuid,
  p_expected_row_version integer,
  p_live_home_score integer,
  p_live_away_score integer,
  p_live_home_penalties integer DEFAULT NULL,
  p_live_away_penalties integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ctx jsonb;
  v_match public.tournament_matches%ROWTYPE;
BEGIN
  v_ctx := public.resolve_helper_session(p_session_hash);

  IF p_live_home_score IS NULL OR p_live_away_score IS NULL
    OR p_live_home_score < 0 OR p_live_away_score < 0
  THEN
    RAISE EXCEPTION 'Invalid live scores' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_match
  FROM public.tournament_matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_match.tournament_id::text IS DISTINCT FROM (v_ctx->>'tournament_id')
    OR v_match.field_id::text IS DISTINCT FROM (v_ctx->>'field_id')
  THEN
    RAISE EXCEPTION 'Field scope violation' USING ERRCODE = '42501';
  END IF;

  IF v_match.status <> 'live' THEN
    RAISE EXCEPTION 'Match is not live' USING ERRCODE = '22023';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_match.tournament_id);

  UPDATE public.tournament_matches
  SET
    live_home_score = p_live_home_score,
    live_away_score = p_live_away_score,
    live_home_penalties = p_live_home_penalties,
    live_away_penalties = p_live_away_penalties,
    row_version = row_version + 1,
    updated_at = now()
  WHERE id = v_match.id
    AND row_version = p_expected_row_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  -- Official scores untouched — standings/KO remain based on home_score/away_score only.
  RETURN jsonb_build_object(
    'ok', true,
    'match_id', v_match.id,
    'row_version', p_expected_row_version + 1,
    'live_home_score', p_live_home_score,
    'live_away_score', p_live_away_score
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.helper_start_match(
  p_session_hash text,
  p_match_id uuid,
  p_expected_row_version integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ctx jsonb;
  v_match public.tournament_matches%ROWTYPE;
BEGIN
  v_ctx := public.resolve_helper_session(p_session_hash);

  SELECT * INTO v_match
  FROM public.tournament_matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_match.tournament_id::text IS DISTINCT FROM (v_ctx->>'tournament_id')
    OR v_match.field_id::text IS DISTINCT FROM (v_ctx->>'field_id')
  THEN
    RAISE EXCEPTION 'Field scope violation' USING ERRCODE = '42501';
  END IF;

  IF v_match.status <> 'scheduled' THEN
    RAISE EXCEPTION 'Match cannot be started from status %', v_match.status
      USING ERRCODE = '22023';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_match.tournament_id);

  UPDATE public.tournament_matches
  SET
    status = 'live',
    actual_started_at = COALESCE(actual_started_at, now()),
    paused_at = NULL,
    live_home_score = COALESCE(live_home_score, 0),
    live_away_score = COALESCE(live_away_score, 0),
    row_version = row_version + 1,
    updated_at = now()
  WHERE id = v_match.id
    AND row_version = p_expected_row_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'match_id', v_match.id,
    'status', 'live',
    'row_version', p_expected_row_version + 1
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.helper_pause_resume_match(
  p_session_hash text,
  p_match_id uuid,
  p_expected_row_version integer,
  p_pause boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ctx jsonb;
  v_match public.tournament_matches%ROWTYPE;
  v_extra integer := 0;
BEGIN
  v_ctx := public.resolve_helper_session(p_session_hash);

  SELECT * INTO v_match
  FROM public.tournament_matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_match.tournament_id::text IS DISTINCT FROM (v_ctx->>'tournament_id')
    OR v_match.field_id::text IS DISTINCT FROM (v_ctx->>'field_id')
  THEN
    RAISE EXCEPTION 'Field scope violation' USING ERRCODE = '42501';
  END IF;

  IF v_match.status <> 'live' THEN
    RAISE EXCEPTION 'Match is not live' USING ERRCODE = '22023';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_match.tournament_id);

  IF p_pause THEN
    IF v_match.paused_at IS NOT NULL THEN
      RETURN jsonb_build_object('ok', true, 'idempotent', true, 'paused', true, 'row_version', v_match.row_version);
    END IF;
    UPDATE public.tournament_matches
    SET paused_at = now(), row_version = row_version + 1, updated_at = now()
    WHERE id = v_match.id AND row_version = p_expected_row_version;
  ELSE
    IF v_match.paused_at IS NULL THEN
      RETURN jsonb_build_object('ok', true, 'idempotent', true, 'paused', false, 'row_version', v_match.row_version);
    END IF;
    v_extra := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (now() - v_match.paused_at)))::integer);
    UPDATE public.tournament_matches
    SET
      pause_total_seconds = pause_total_seconds + v_extra,
      paused_at = NULL,
      row_version = row_version + 1,
      updated_at = now()
    WHERE id = v_match.id AND row_version = p_expected_row_version;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'match_id', v_match.id,
    'paused', p_pause,
    'row_version', p_expected_row_version + 1
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.helper_finish_match(
  p_session_hash text,
  p_match_id uuid,
  p_expected_row_version integer,
  p_home_score integer DEFAULT NULL,
  p_away_score integer DEFAULT NULL,
  p_decided_by text DEFAULT 'regular',
  p_home_penalties integer DEFAULT NULL,
  p_away_penalties integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ctx jsonb;
  v_match public.tournament_matches%ROWTYPE;
  v_home integer;
  v_away integer;
  v_home_pen integer;
  v_away_pen integer;
  v_decided text;
BEGIN
  v_ctx := public.resolve_helper_session(p_session_hash);

  SELECT * INTO v_match
  FROM public.tournament_matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_match.tournament_id::text IS DISTINCT FROM (v_ctx->>'tournament_id')
    OR v_match.field_id::text IS DISTINCT FROM (v_ctx->>'field_id')
  THEN
    RAISE EXCEPTION 'Field scope violation' USING ERRCODE = '42501';
  END IF;

  IF v_match.status = 'completed' THEN
    RETURN jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'match_id', v_match.id,
      'row_version', v_match.row_version,
      'status', 'completed'
    );
  END IF;

  IF v_match.status <> 'live' THEN
    RAISE EXCEPTION 'Match cannot be finished from status %', v_match.status
      USING ERRCODE = '22023';
  END IF;

  IF v_match.row_version IS DISTINCT FROM p_expected_row_version THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  PERFORM public.assert_tournament_editable_for_control(v_match.tournament_id);

  v_home := COALESCE(p_home_score, v_match.live_home_score, v_match.home_score);
  v_away := COALESCE(p_away_score, v_match.live_away_score, v_match.away_score);
  IF v_home IS NULL OR v_away IS NULL THEN
    RAISE EXCEPTION 'Scores required to finish' USING ERRCODE = '22023';
  END IF;

  v_decided := COALESCE(NULLIF(btrim(p_decided_by), ''), 'regular');
  IF v_decided NOT IN ('regular', 'penalties') THEN
    RAISE EXCEPTION 'Invalid decided_by' USING ERRCODE = '22023';
  END IF;

  v_home_pen := COALESCE(p_home_penalties, v_match.live_home_penalties);
  v_away_pen := COALESCE(p_away_penalties, v_match.live_away_penalties);
  IF v_decided = 'penalties' AND (v_home_pen IS NULL OR v_away_pen IS NULL) THEN
    RAISE EXCEPTION 'Penalty scores required' USING ERRCODE = '22023';
  END IF;

  UPDATE public.tournament_matches
  SET
    home_score = v_home,
    away_score = v_away,
    decided_by = v_decided,
    home_penalties = CASE WHEN v_decided = 'penalties' THEN v_home_pen ELSE home_penalties END,
    away_penalties = CASE WHEN v_decided = 'penalties' THEN v_away_pen ELSE away_penalties END,
    status = 'completed',
    actual_ended_at = COALESCE(actual_ended_at, now()),
    paused_at = NULL,
    live_home_score = NULL,
    live_away_score = NULL,
    live_home_penalties = NULL,
    live_away_penalties = NULL,
    manual_override = true,
    row_version = row_version + 1,
    updated_at = now()
  WHERE id = v_match.id
    AND row_version = p_expected_row_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Row version conflict' USING ERRCODE = '40001';
  END IF;

  INSERT INTO public.tournament_control_audit (
    tournament_id, actor_type, helper_token_id, action, entity_type, entity_id, payload
  ) VALUES (
    v_match.tournament_id, 'helper', (v_ctx->>'token_id')::uuid, 'helper_finish_match', 'match', v_match.id,
    jsonb_build_object('home_score', v_home, 'away_score', v_away, 'decided_by', v_decided)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'match_id', v_match.id,
    'status', 'completed',
    'row_version', p_expected_row_version + 1,
    'home_score', v_home,
    'away_score', v_away
  );
END;
$$;

REVOKE ALL ON FUNCTION public.assert_tournament_editable_for_control(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.issue_tournament_helper_token(uuid, uuid, text, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revoke_tournament_helper_token(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revoke_all_tournament_helper_tokens(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.renew_tournament_helper_token(uuid, text, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.resolve_helper_session(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.helper_set_live_score(text, uuid, integer, integer, integer, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.helper_start_match(text, uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.helper_pause_resume_match(text, uuid, integer, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.helper_finish_match(text, uuid, integer, integer, integer, text, integer, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.issue_tournament_helper_token(uuid, uuid, text, text, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_tournament_helper_token(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_all_tournament_helper_tokens(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.renew_tournament_helper_token(uuid, text, timestamptz) TO authenticated;

-- Helper exchange/mutations: service_role only (Next.js server), never anon/authenticated client.
GRANT EXECUTE ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.resolve_helper_session(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.helper_set_live_score(text, uuid, integer, integer, integer, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.helper_start_match(text, uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.helper_pause_resume_match(text, uuid, integer, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.helper_finish_match(text, uuid, integer, integer, integer, text, integer, integer) TO service_role;
