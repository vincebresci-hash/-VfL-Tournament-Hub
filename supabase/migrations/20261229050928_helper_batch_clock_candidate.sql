-- Tested only against disposable CI. No match data is changed by applying
-- this migration. The private cron worker only finishes elapsed Bambini games.
create function public.helper_start_matches_together(
  p_session_hash text, p_match_ids uuid[], p_expected_row_versions integer[]
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  ctx jsonb;
  m public.tournament_matches%rowtype;
  n integer := coalesce(cardinality(p_match_ids),0);
  seen integer := 0;
  tid uuid;
  slot timestamptz;
  slot_phase text;
  fields uuid[] := array[]::uuid[];
  results jsonb := '[]'::jsonb;
  v integer;
begin
  if n < 2 or n > 12 or coalesce(cardinality(p_expected_row_versions),0) <> n
     or array_ndims(p_match_ids) <> 1 or array_ndims(p_expected_row_versions) <> 1
     or array_lower(p_match_ids,1) <> 1 or array_lower(p_expected_row_versions,1) <> 1
     or (select count(distinct x) from unnest(p_match_ids) x) <> n
     or exists(select 1 from unnest(p_expected_row_versions) x where x is null or x < 1)
  then raise exception 'Invalid simultaneous start selection' using errcode='22023'; end if;
  ctx := public.resolve_helper_session(p_session_hash);
  tid := (ctx->>'tournament_id')::uuid;
  -- Acquire all target row locks in a deterministic order before calling the
  -- existing single-game start RPC. All calls share transaction now().
  for m in select * from public.tournament_matches where id=any(p_match_ids)
    order by id for update
  loop
    if m.tournament_id is distinct from tid or not public.helper_ctx_allows_field(ctx,m.field_id)
      then raise exception 'Field scope violation' using errcode='42501'; end if;
    v := p_expected_row_versions[array_position(p_match_ids,m.id)];
    if m.row_version is distinct from v then raise exception 'Row version conflict' using errcode='40001'; end if;
    if m.status <> 'scheduled' or m.actual_started_at is not null or m.scheduled_at is null
       or m.field_id is null or m.field_id=any(fields)
       or (m.home_application_id is null and m.home_external_team_id is null)
       or (m.away_application_id is null and m.away_external_team_id is null)
    then raise exception 'Match cannot be started together' using errcode='22023'; end if;
    if seen=0 then slot:=m.scheduled_at; slot_phase:=m.phase;
    elsif slot is distinct from m.scheduled_at or slot_phase is distinct from m.phase
      then raise exception 'Matches must have the same planned kickoff and phase' using errcode='22023'; end if;
    fields:=array_append(fields,m.field_id);
    seen:=seen+1;
  end loop;
  if seen<>n then raise exception 'Match not found' using errcode='22023'; end if;
  -- Existing guarded start RPC owns the private lifecycle assertion. Lock
  -- the same tournament row here without broadening that function's grants.
  perform 1 from public.tournaments where id=tid for update;
  if not found then raise exception 'Tournament not found' using errcode='22023'; end if;
  -- Recheck field order while serialized against the existing start RPC.
  for m in select * from public.tournament_matches where id=any(p_match_ids) order by id
  loop
    if m.id is distinct from (
      select next.id from public.tournament_matches next
      where next.tournament_id=tid and next.field_id=m.field_id and next.status='scheduled'
      order by case when next.phase='knockout' then 1 else 0 end,
        next.scheduled_at nulls last,next.sort_order,next.id limit 1
    ) then raise exception 'Match is not the next scheduled match' using errcode='22023'; end if;
    results:=results || jsonb_build_array(public.helper_start_match(
      p_session_hash,m.id,p_expected_row_versions[array_position(p_match_ids,m.id)]
    ));
  end loop;
  return jsonb_build_object('ok',true,'started_at',now(),'matches',results);
end
$$;
revoke all on function public.helper_start_matches_together(text,uuid[],integer[]) from public,anon,authenticated;
grant execute on function public.helper_start_matches_together(text,uuid[],integer[]) to service_role;

-- Only the database scheduler can execute this worker. No viewer polling,
-- browser writes, service endpoint, helper session or public RPC is needed.
create schema vfl_match_clock;
revoke all on schema vfl_match_clock from public,anon,authenticated,service_role;

create function vfl_match_clock.finish_due_bambini_matches()
returns integer language plpgsql security invoker set search_path='' as $$
declare
  m public.tournament_matches%rowtype;
  locked_tournament uuid;
  due_at timestamptz;
  finished integer := 0;
  stamp timestamptz := clock_timestamp();
begin
  for m in
    select mr.* from public.tournament_matches mr
    join public.tournaments t on t.id=mr.tournament_id
    where mr.status='live' and mr.phase='group'
      and mr.actual_started_at is not null and mr.actual_ended_at is null
      and mr.paused_at is null and mr.extra_time_started_at is null
      and mr.actual_started_at + make_interval(mins=>mr.duration_minutes,secs=>mr.pause_total_seconds) <= stamp
      and t.archived_at is null and t.status::text<>'completed'
      and t.lifecycle_state is distinct from 'completed'
      and public.bambini_sponsor_is_eligible(t.competition_format::text,t.age_group::text,t.play_format)
    order by mr.id limit 64 for update of mr skip locked
  loop
    -- Same lock order as manual finish (match then tournament); skip a locked
    -- tournament and retry next tick instead of competing with the helper.
    select t.id into locked_tournament from public.tournaments t
      where t.id=m.tournament_id and t.archived_at is null and t.status::text<>'completed'
        and t.lifecycle_state is distinct from 'completed'
        and public.bambini_sponsor_is_eligible(t.competition_format::text,t.age_group::text,t.play_format)
      for update skip locked;
    if not found then continue; end if;
    due_at := m.actual_started_at + make_interval(mins=>m.duration_minutes,secs=>m.pause_total_seconds);
    update public.tournament_matches set status='completed',
      actual_ended_at=due_at, paused_at=null,
      home_score=null,away_score=null,home_penalties=null,away_penalties=null,decided_by='regular',
      live_home_score=null,live_away_score=null,live_home_penalties=null,live_away_penalties=null,
      manual_override=true, row_version=row_version+1, updated_at=stamp
      where id=m.id and status='live' and row_version=m.row_version and paused_at is null;
    if found then
      insert into public.tournament_control_audit(tournament_id,actor_type,action,entity_type,entity_id,payload)
        values(m.tournament_id,'system','bambini_auto_finish','match',m.id,
          jsonb_build_object('actual_ended_at',due_at,'row_version',m.row_version+1,'reason','regulation_elapsed'));
      finished:=finished+1;
    end if;
  end loop;
  return finished;
end
$$;
revoke all on function vfl_match_clock.finish_due_bambini_matches() from public,anon,authenticated,service_role;

-- Cron runs at the database, never on a spectator or helper client.
-- Partial index avoids scanning historic matches on the 10-second tick.
create index tournament_matches_bambini_clock_due_idx on public.tournament_matches
  (actual_started_at, tournament_id)
  where status='live' and phase='group' and paused_at is null and actual_started_at is not null and actual_ended_at is null and extra_time_started_at is null;
-- The plain-PG contract harness has no Supabase extensions. The real local
-- Supabase CI and production release gate MUST prove this job is active.
do $cron_setup$
begin
  if exists(select 1 from pg_available_extensions where name='pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('vfl-bambini-auto-finish','10 seconds','select vfl_match_clock.finish_due_bambini_matches()');
  else
    raise notice 'pg_cron unavailable in plain PostgreSQL contract harness; scheduler must be verified before release';
  end if;
end
$cron_setup$;
