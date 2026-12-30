-- Production ACL compatibility: keep public RPCs invoker-only and base-table
-- grants unchanged. Private entrypoints preserve the exact pilot/session checks
-- and are callable only by the server's service_role, never anon/authenticated.
create schema match_center_private;
revoke all on schema match_center_private from public, anon, authenticated;
grant usage on schema match_center_private to service_role;

alter function public.match_center_public_snapshot(uuid) set schema match_center_private;
alter function public.match_center_helper_snapshot(text,uuid) set schema match_center_private;
alter function public.match_center_helper_action(text,uuid,uuid,timestamptz,text,uuid,text,text) set schema match_center_private;
alter function match_center_private.match_center_public_snapshot(uuid) security definer;
alter function match_center_private.match_center_helper_snapshot(text,uuid) security definer;
alter function match_center_private.match_center_helper_action(text,uuid,uuid,timestamptz,text,uuid,text,text) security definer;
-- All three original functions already have a fixed empty search_path, and
-- all table/function references in their bodies are schema-qualified.
revoke all on function match_center_private.match_center_public_snapshot(uuid),
  match_center_private.match_center_helper_snapshot(text,uuid),
  match_center_private.match_center_helper_action(text,uuid,uuid,timestamptz,text,uuid,text,text)
  from public,anon,authenticated;
grant execute on function match_center_private.match_center_public_snapshot(uuid),
  match_center_private.match_center_helper_snapshot(text,uuid),
  match_center_private.match_center_helper_action(text,uuid,uuid,timestamptz,text,uuid,text,text)
  to service_role;

create function public.match_center_public_snapshot(p_tournament_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select match_center_private.match_center_public_snapshot(p_tournament_id);
$$;
create function public.match_center_helper_snapshot(p_session_hash text,p_field_id uuid)
returns jsonb language sql security invoker set search_path='' as $$
  select match_center_private.match_center_helper_snapshot(p_session_hash,p_field_id);
$$;
create function public.match_center_helper_action(p_session_hash text,p_field_id uuid,p_match_id uuid,p_expected_started_at timestamptz,p_operation text,p_event_id uuid,p_kind text,p_side text)
returns jsonb language sql security invoker set search_path='' as $$
  select match_center_private.match_center_helper_action(p_session_hash,p_field_id,p_match_id,p_expected_started_at,p_operation,p_event_id,p_kind,p_side);
$$;
revoke all on function public.match_center_public_snapshot(uuid),
  public.match_center_helper_snapshot(text,uuid),
  public.match_center_helper_action(text,uuid,uuid,timestamptz,text,uuid,text,text)
  from public,anon,authenticated;
grant execute on function public.match_center_public_snapshot(uuid),
  public.match_center_helper_snapshot(text,uuid),
  public.match_center_helper_action(text,uuid,uuid,timestamptz,text,uuid,text,text)
  to service_role;
