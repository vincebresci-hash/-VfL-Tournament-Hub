-- Release 7.1.1 Hotfix — bind helper session expiry to token.expires_at.
-- PREPARED ONLY. Do NOT apply without separate Owner Freigabe.
-- Shared Preview/Production DB: applying this changes Production schema.
--
-- Root cause (proven):
--   exchange_tournament_helper_token sets session.expires_at = now()+TTL
--   (RPC clamp 300..86400), independent of tournament_helper_tokens.expires_at.
--   service_role has EXECUTE on helper RPCs but no table SELECT/UPDATE grants
--   on helper tokens/sessions, so app-side alignment via PostgREST UPDATE cannot
--   bind the session row. Cookie maxAge previously also capped below the admin
--   window. Token itself is NOT single-use; stripping ?token= after exchange makes
--   cookie loss look like one-shot access.
--
-- This migration:
--   1) Binds session.expires_at := token.expires_at at exchange (never extends).
--   2) Returns token_created_at / token_expires_at from exchange + resolve.
--   3) Grants minimal service_role SELECT/UPDATE for optional app alignment.
--   4) Keeps EXECUTE service_role-only; no anon/authenticated write path.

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

  -- Authoritative window = absolute token.expires_at (admin-chosen).
  -- Reopen / idle / re-exchange never extends past this instant.
  v_expires := v_token.expires_at;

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
      'token_expires_at', v_token.expires_at
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'session_id', v_session_id,
    'tournament_id', v_token.tournament_id,
    'field_id', v_token.field_id,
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
    'expires_at', LEAST(v_session.expires_at, v_token.expires_at),
    'token_expires_at', v_token.expires_at,
    'token_created_at', v_token.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) FROM anon;
REVOKE ALL ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) TO service_role;

REVOKE ALL ON FUNCTION public.resolve_helper_session(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.resolve_helper_session(text) FROM anon;
REVOKE ALL ON FUNCTION public.resolve_helper_session(text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_helper_session(text) TO service_role;

-- Minimal table grants so optional app-side session alignment can UPDATE expires_at
-- and read token windows without opening anon/authenticated write paths.
GRANT SELECT ON TABLE public.tournament_helper_tokens TO service_role;
GRANT SELECT, UPDATE ON TABLE public.tournament_helper_sessions TO service_role;

COMMENT ON FUNCTION public.exchange_tournament_helper_token(text, text, integer) IS
  'R7.1.1: reusable helper token exchange; session.expires_at bound to token.expires_at; service_role only.';

COMMENT ON FUNCTION public.resolve_helper_session(text) IS
  'R7.1.1: resolve helper session; returns token_created_at/token_expires_at; service_role only.';
