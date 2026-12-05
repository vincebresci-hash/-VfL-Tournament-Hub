-- Release 7.1 — control audit log (no tokens/PII in payload by contract).
-- Local/CI apply only; production requires Freigabe.

CREATE TABLE IF NOT EXISTS public.tournament_control_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id uuid NOT NULL REFERENCES public.tournaments (id) ON DELETE CASCADE,
  actor_type text NOT NULL,
  actor_user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  helper_token_id uuid,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tournament_control_audit_actor_type_check
    CHECK (actor_type IN ('admin', 'helper', 'system')),
  CONSTRAINT tournament_control_audit_action_len
    CHECK (char_length(btrim(action)) BETWEEN 1 AND 80),
  CONSTRAINT tournament_control_audit_entity_type_len
    CHECK (char_length(btrim(entity_type)) BETWEEN 1 AND 80)
);

CREATE INDEX IF NOT EXISTS tournament_control_audit_tournament_created_idx
  ON public.tournament_control_audit (tournament_id, created_at DESC);

ALTER TABLE public.tournament_control_audit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tournament_control_audit_admin_select ON public.tournament_control_audit;
CREATE POLICY tournament_control_audit_admin_select
  ON public.tournament_control_audit
  FOR SELECT
  TO authenticated
  USING (
    public.has_rbac_permission('schedule.manage')
    OR public.has_rbac_permission('results.manage')
    OR public.has_rbac_permission('tournaments.manage')
  );

REVOKE ALL ON TABLE public.tournament_control_audit FROM anon;
GRANT SELECT ON TABLE public.tournament_control_audit TO authenticated;

COMMENT ON TABLE public.tournament_control_audit IS
  'R7.1 control actions audit. Payload must never contain plaintext tokens or PII.';
