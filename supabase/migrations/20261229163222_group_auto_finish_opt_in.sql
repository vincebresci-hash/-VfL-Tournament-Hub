-- Group/league auto-finish is explicit opt-in, default off for every scoring tournament.
-- Retain the existing Bambini worker and all existing public/role grants.
create schema vfl_group_clock_settings;
revoke all on schema vfl_group_clock_settings from public,anon,authenticated,service_role;
grant usage on schema vfl_group_clock_settings to authenticated;

create table vfl_group_clock_settings.tournament_settings (
  tournament_id uuid primary key references public.tournaments(id) on delete cascade,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table vfl_group_clock_settings.tournament_settings enable row level security;
revoke all on table vfl_group_clock_settings.tournament_settings from public,anon,authenticated,service_role;

create function vfl_group_clock_settings.read_setting(p_tournament_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  t public.tournaments%rowtype;
  blocked text;
  flag boolean;
begin
  if auth.uid() is null or public.has_rbac_permission('results.manage') is not true then
    raise exception 'Not authorized' using errcode='42501';
  end if;
  select * into t from public.tournaments where id=p_tournament_id;
  if not found then raise exception 'Tournament not found' using errcode='22023'; end if;
  select coalesce((select enabled from vfl_group_clock_settings.tournament_settings where tournament_id=t.id),false) into flag;
  if public.bambini_sponsor_is_eligible(t.competition_format::text,t.age_group::text,t.play_format) then
    blocked:='bambini';
  elsif t.archived_at is not null or t.status::text='completed' or t.lifecycle_state in ('completed','knockout_stage') then
    blocked:='locked';
  elsif exists(select 1 from public.tournament_matches m where m.tournament_id=t.id and m.status='live') then
    blocked:='live';
  end if;
  return jsonb_build_object('enabled',flag,'can_change',blocked is null,'reason',blocked);
end $$;
revoke all on function vfl_group_clock_settings.read_setting(uuid) from public,anon,authenticated,service_role;
grant execute on function vfl_group_clock_settings.read_setting(uuid) to authenticated;

create function vfl_group_clock_settings.write_setting(p_tournament_id uuid,p_enabled boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  config jsonb;
  old_flag boolean;
begin
  if auth.uid() is null or public.has_rbac_permission('results.manage') is not true then
    raise exception 'Not authorized' using errcode='42501';
  end if;
  if p_enabled is null then raise exception 'Invalid setting' using errcode='22023'; end if;
  -- Same tournament lock as clock worker and manual match start/finish.
  perform 1 from public.tournaments where id=p_tournament_id for update;
  if not found then raise exception 'Tournament not found' using errcode='22023'; end if;
  config:=vfl_group_clock_settings.read_setting(p_tournament_id);
  if not (config->>'can_change')::boolean then
    raise exception 'Setting locked' using errcode='23514';
  end if;
  old_flag:=(config->>'enabled')::boolean;
  if old_flag is distinct from p_enabled then
    insert into vfl_group_clock_settings.tournament_settings(tournament_id,enabled)
      values(p_tournament_id,p_enabled)
      on conflict(tournament_id) do update set enabled=excluded.enabled,updated_at=now();
    insert into public.tournament_control_audit(tournament_id,actor_type,actor_user_id,action,entity_type,entity_id,payload)
      values(p_tournament_id,'admin',auth.uid(),'group_auto_finish.setting','tournament',p_tournament_id,
        jsonb_build_object('enabled',p_enabled,'previous',old_flag));
  end if;
  return vfl_group_clock_settings.read_setting(p_tournament_id);
end $$;
revoke all on function vfl_group_clock_settings.write_setting(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function vfl_group_clock_settings.write_setting(uuid,boolean) to authenticated;

create function public.get_group_auto_finish(p_tournament_id uuid)
returns jsonb language sql security invoker set search_path='' as $$
  select vfl_group_clock_settings.read_setting(p_tournament_id)
$$;
revoke all on function public.get_group_auto_finish(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_group_auto_finish(uuid) to authenticated;

create function public.set_group_auto_finish(p_tournament_id uuid,p_enabled boolean)
returns jsonb language sql security invoker set search_path='' as $$
  select vfl_group_clock_settings.write_setting(p_tournament_id,p_enabled)
$$;
revoke all on function public.set_group_auto_finish(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.set_group_auto_finish(uuid,boolean) to authenticated;

-- Existing pg_cron job retains its identity and ten-second cadence. Only the
-- trusted database scheduler can execute this worker. No spectator writes.
create or replace function vfl_match_clock.finish_due_bambini_matches()
returns integer language plpgsql security invoker set search_path='' as $$
declare
  m public.tournament_matches%rowtype;
  trow public.tournaments%rowtype;
  no_scoring boolean;
  due_at timestamptz;
  finished integer := 0;
  stamp timestamptz := clock_timestamp();
  final_home integer;
  final_away integer;
begin
  for m in
    select mr.* from public.tournament_matches mr
    join public.tournaments t on t.id=mr.tournament_id
    left join vfl_group_clock_settings.tournament_settings s on s.tournament_id=t.id
    where mr.status='live' and mr.phase='group'
      and mr.actual_started_at is not null and mr.actual_ended_at is null
      and mr.paused_at is null and mr.extra_time_started_at is null
      and mr.actual_started_at + make_interval(mins=>mr.duration_minutes,secs=>mr.pause_total_seconds) <= stamp
      and t.archived_at is null and t.status::text<>'completed'
      and t.lifecycle_state is distinct from 'completed'
      and (public.bambini_sponsor_is_eligible(t.competition_format::text,t.age_group::text,t.play_format)
        or (s.enabled is true and t.lifecycle_state is distinct from 'knockout_stage'
          and mr.live_home_score is not null and mr.live_away_score is not null
          and mr.decided_by='regular' and mr.live_home_penalties is null and mr.live_away_penalties is null
          and mr.home_penalties is null and mr.away_penalties is null))
    order by mr.id limit 64 for update of mr skip locked
  loop
    -- Recheck eligibility and opt-in while the tournament row is locked.
    select t.* into trow from public.tournaments t
      where t.id=m.tournament_id and t.archived_at is null and t.status::text<>'completed'
        and t.lifecycle_state is distinct from 'completed'
      for update skip locked;
    if not found then continue; end if;
    no_scoring:=public.bambini_sponsor_is_eligible(trow.competition_format::text,trow.age_group::text,trow.play_format);
    if not no_scoring then
      if trow.lifecycle_state='knockout_stage'
        or not exists(select 1 from vfl_group_clock_settings.tournament_settings s where s.tournament_id=trow.id and s.enabled)
        or m.live_home_score is null or m.live_away_score is null or m.decided_by<>'regular'
        or m.live_home_penalties is not null or m.live_away_penalties is not null
        or m.home_penalties is not null or m.away_penalties is not null
      then continue; end if;
      final_home:=m.live_home_score;
      final_away:=m.live_away_score;
    else
      final_home:=null;
      final_away:=null;
    end if;
    due_at := m.actual_started_at + make_interval(mins=>m.duration_minutes,secs=>m.pause_total_seconds);
    update public.tournament_matches set status='completed',
      actual_ended_at=due_at, paused_at=null,
      home_score=final_home,away_score=final_away,home_penalties=null,away_penalties=null,decided_by='regular',
      live_home_score=null,live_away_score=null,live_home_penalties=null,live_away_penalties=null,
      manual_override=true, row_version=row_version+1, updated_at=stamp
      where id=m.id and status='live' and row_version=m.row_version and paused_at is null;
    if found then
      insert into public.tournament_control_audit(tournament_id,actor_type,action,entity_type,entity_id,payload)
        values(m.tournament_id,'system',case when no_scoring then 'bambini_auto_finish' else 'group_auto_finish' end,'match',m.id,
          jsonb_build_object('actual_ended_at',due_at,'row_version',m.row_version+1,'reason','regulation_elapsed','home_score',final_home,'away_score',final_away));
      finished:=finished+1;
    end if;
  end loop;
  return finished;
end
$$;
revoke all on function vfl_match_clock.finish_due_bambini_matches() from public,anon,authenticated,service_role;
