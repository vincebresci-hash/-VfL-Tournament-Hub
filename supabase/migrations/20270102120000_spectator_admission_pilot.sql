-- Isolated, bounded lease pool; no references or locks on match/tournament data.
-- Do not apply to production until the complete local contract has passed.
create schema vfl_spectator_admission;
revoke all on schema vfl_spectator_admission from public, anon, authenticated, service_role;
grant usage on schema vfl_spectator_admission to service_role;
create table vfl_spectator_admission.leases (
  session_id uuid primary key,
  expires_at timestamptz not null
);
alter table vfl_spectator_admission.leases enable row level security;
revoke all on table vfl_spectator_admission.leases from public, anon, authenticated, service_role;

create function vfl_spectator_admission.try_lease(p_session_id uuid, p_limit integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  at_time timestamptz;
  expiry timestamptz;
begin
  if auth.uid() is not null or p_session_id is null or p_limit is null or p_limit not in (50,100,150)
    then raise exception 'Invalid spectator admission' using errcode='42501'; end if;
  -- Single globally serialized, non-blocking admission transaction. Never
  -- queue callers or lock any operational tables; overloaded calls fail closed.
  if not pg_try_advisory_xact_lock(7010212, 5050150)
    then return jsonb_build_object('ok',false,'reason','busy'); end if;
  at_time := clock_timestamp();
  delete from vfl_spectator_admission.leases where expires_at <= at_time;
  select l.expires_at into expiry from vfl_spectator_admission.leases l where l.session_id=p_session_id;
  if found then
    if expiry <= at_time + interval '150 seconds' then
      expiry := at_time + interval '5 minutes';
      update vfl_spectator_admission.leases set expires_at=expiry where session_id=p_session_id;
    end if;
  else
    if (select count(*) from vfl_spectator_admission.leases) >= p_limit
      then return jsonb_build_object('ok',false,'reason','full'); end if;
    expiry := at_time + interval '5 minutes';
    insert into vfl_spectator_admission.leases(session_id,expires_at) values(p_session_id,expiry);
  end if;
  return jsonb_build_object('ok',true,'expires_at_epoch',floor(extract(epoch from expiry))::bigint);
end
$$;
revoke all on function vfl_spectator_admission.try_lease(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function vfl_spectator_admission.try_lease(uuid,integer) to service_role;

create function public.spectator_try_lease(p_session_id uuid,p_limit integer)
returns jsonb language sql security invoker set search_path='' as $$
  select vfl_spectator_admission.try_lease(p_session_id,p_limit)
$$;
revoke all on function public.spectator_try_lease(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.spectator_try_lease(uuid,integer) to service_role;
