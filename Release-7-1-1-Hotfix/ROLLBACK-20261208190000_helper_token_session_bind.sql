-- ROLLBACK for 20261208190000_helper_token_session_bind
-- Restores exchange_tournament_helper_token + resolve_helper_session bodies
-- from 20261206121000_release_7_1_helper_tokens.sql (pre-session-bind).
-- Do NOT run unless Owner explicitly requests rollback after apply.
-- Does not delete migration history rows; restore function bodies only.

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
    'expires_at', LEAST(v_session.expires_at, v_token.expires_at)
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
