-- Additive, opt-in. No backfill, no score or schedule changes.
create table public.tournament_goal_ticker_settings (
  tournament_id uuid primary key references public.tournaments(id) on delete cascade,
  animation boolean not null default false,
  history boolean not null default false,
  sponsor_mode text not null default 'main' check (sponsor_mode in ('main','fixed','rotate','none')),
  sponsor_ids uuid[] not null default '{}' check (cardinality(sponsor_ids) <= 32)
);
create table public.tournament_goal_ticker_fields (
  field_id uuid primary key references public.tournament_fields(id) on delete cascade,
  enabled boolean not null default true,
  sponsor_mode text check (sponsor_mode in ('main','fixed','rotate','none')),
  sponsor_ids uuid[] not null default '{}' check (cardinality(sponsor_ids) <= 32)
);
create table public.tournament_goal_ticker_events (
  match_id uuid primary key references public.tournament_matches(id) on delete cascade,
  events jsonb not null default '[]' check (jsonb_typeof(events) = 'array')
);
alter table public.tournament_goal_ticker_settings enable row level security;
alter table public.tournament_goal_ticker_fields enable row level security;
alter table public.tournament_goal_ticker_events enable row level security;
revoke all on public.tournament_goal_ticker_settings, public.tournament_goal_ticker_fields, public.tournament_goal_ticker_events from public, anon, authenticated;
grant select on public.tournament_goal_ticker_settings, public.tournament_goal_ticker_fields, public.tournament_goal_ticker_events to anon, authenticated;
grant insert, update on public.tournament_goal_ticker_settings to authenticated;
grant select, insert, update, delete on public.tournament_goal_ticker_settings, public.tournament_goal_ticker_fields, public.tournament_goal_ticker_events to service_role;
create policy goal_ticker_settings_read on public.tournament_goal_ticker_settings for select to anon, authenticated using (
  exists (select 1 from public.tournaments t where t.id=tournament_id and t.live_published_at is not null)
);
create policy goal_ticker_settings_admin on public.tournament_goal_ticker_settings for all to authenticated
  using ((select public.has_rbac_permission('tournaments.manage')))
  with check ((select public.has_rbac_permission('tournaments.manage')));
create policy goal_ticker_fields_read on public.tournament_goal_ticker_fields for select to anon, authenticated using (
  exists (select 1 from public.tournament_fields f join public.tournaments t on t.id=f.tournament_id where f.id=field_id and t.live_published_at is not null)
);
create policy goal_ticker_events_read on public.tournament_goal_ticker_events for select to anon, authenticated using (
  exists (
    select 1 from public.tournament_matches m
    join public.tournaments t on t.id=m.tournament_id
    join public.tournament_goal_ticker_settings s on s.tournament_id=t.id
    left join public.tournament_goal_ticker_fields f on f.field_id=m.field_id
    where m.id=match_id and t.live_published_at is not null and (s.animation or s.history)
      and coalesce(f.enabled,true) and m.field_id is not null and m.status in ('live','completed')
  )
);

-- The existing RPC is still the sole scoring authority. The wrapper only carries
-- the intent from the existing +1 button into the same validated transaction.
create function public.helper_set_live_score_with_goal(
  p_session_hash text, p_match_id uuid, p_expected_row_version integer,
  p_live_home_score integer, p_live_away_score integer,
  p_goal_side text
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result jsonb;
begin
  if p_goal_side not in ('home','away') or p_goal_side is null then
    raise exception 'Invalid goal intent' using errcode='22023';
  end if;
  perform set_config('vfl.goal_intent',p_match_id::text || ':' || p_goal_side,true);
  result := public.helper_set_live_score(p_session_hash,p_match_id,p_expected_row_version,p_live_home_score,p_live_away_score,null,null);
  perform set_config('vfl.goal_intent','',true);
  return result;
end;
$$;
revoke all on function public.helper_set_live_score_with_goal(text,uuid,integer,integer,integer,text) from public,anon,authenticated;
grant execute on function public.helper_set_live_score_with_goal(text,uuid,integer,integer,integer,text) to service_role;

-- Internal trigger: never invent events from old scores or official score edits.
create schema if not exists goal_ticker_internal;
revoke all on schema goal_ticker_internal from public, anon, authenticated;
create function goal_ticker_internal.capture() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  h integer := coalesce(old.live_home_score,0);
  a integer := coalesce(old.live_away_score,0);
  nh integer := coalesce(new.live_home_score,0);
  na integer := coalesce(new.live_away_score,0);
  side text;
  previous jsonb;
  last_event jsonb;
  removed_ordinal bigint;
  elapsed integer;
  active boolean;
begin
  if new.status in ('scheduled','cancelled') or old.status <> 'live' then
    if new.status is distinct from old.status or new.home_score is distinct from old.home_score or new.away_score is distinct from old.away_score
      or new.home_application_id is distinct from old.home_application_id or new.away_application_id is distinct from old.away_application_id
      or new.home_external_team_id is distinct from old.home_external_team_id or new.away_external_team_id is distinct from old.away_external_team_id
      or new.field_id is distinct from old.field_id then
      delete from public.tournament_goal_ticker_events where match_id=new.id;
    end if;
    return new;
  end if;
  if new.field_id is distinct from old.field_id or new.actual_started_at is distinct from old.actual_started_at
    or new.home_application_id is distinct from old.home_application_id or new.away_application_id is distinct from old.away_application_id
    or new.home_external_team_id is distinct from old.home_external_team_id or new.away_external_team_id is distinct from old.away_external_team_id then
    delete from public.tournament_goal_ticker_events where match_id=new.id;
    return new;
  end if;
  if new.status='completed' then
    if new.home_score is distinct from h or new.away_score is distinct from a then
      delete from public.tournament_goal_ticker_events where match_id=new.id;
    end if;
    return new;
  end if;
  if h=nh and a=na then return new; end if;
  select (s.animation or s.history) and coalesce(f.enabled,true) into active
    from public.tournament_goal_ticker_settings s
    left join public.tournament_goal_ticker_fields f on f.field_id=new.field_id
    where s.tournament_id=new.tournament_id and new.field_id is not null;
  if not coalesce(active,false) then
    delete from public.tournament_goal_ticker_events where match_id=new.id;
    return new;
  end if;
  select events into previous from public.tournament_goal_ticker_events where match_id=new.id;
  previous := coalesce(previous,'[]'::jsonb);
  last_event := previous->-1;
  -- Unknown score baseline is allowed, but only actual confirmed clicks become events.
  if last_event is not null and ((last_event->>'home')::integer <> h or (last_event->>'away')::integer <> a) then
    previous := '[]'::jsonb;
  end if;
  side := case when nh=h+1 and na=a then 'home' when na=a+1 and nh=h then 'away' end;
  if side is not null and current_setting('vfl.goal_intent',true)=new.id::text || ':' || side
    and new.live_home_penalties is not distinct from old.live_home_penalties
    and new.live_away_penalties is not distinct from old.live_away_penalties then
    -- Server-recorded time rather than inferred match minutes (pauses/extra time).
    elapsed := greatest(0, floor(extract(epoch from (coalesce(new.paused_at,clock_timestamp())-new.actual_started_at)))::integer-coalesce(new.pause_total_seconds,0));
    previous := previous || jsonb_build_array(jsonb_build_object(
      'id',new.row_version,'side',side,'home',nh,'away',na,'recordedAt',clock_timestamp(),'elapsedSeconds',elapsed
    ));
  elsif (nh=h-1 and na=a) or (na=a-1 and nh=h) then
    side := case when nh=h-1 then 'home' else 'away' end;
    select max(ord) into removed_ordinal from jsonb_array_elements(previous) with ordinality as x(ev,ord) where ev->>'side'=side;
    if removed_ordinal is null then previous := '[]'::jsonb;
    else
      select coalesce(jsonb_agg(case when ord>removed_ordinal then
        jsonb_set(ev,array[side],to_jsonb((ev->>side)::integer-1)) else ev end order by ord),'[]'::jsonb)
        into previous from jsonb_array_elements(previous) with ordinality as x(ev,ord) where ord<>removed_ordinal;
    end if;
  else
    previous := '[]'::jsonb;
  end if;
  if jsonb_array_length(previous)=0 then
    delete from public.tournament_goal_ticker_events where match_id=new.id;
  else
    insert into public.tournament_goal_ticker_events(match_id,events) values(new.id,previous)
    on conflict(match_id) do update set events=excluded.events;
  end if;
  return new;
end;
$$;
revoke all on function goal_ticker_internal.capture() from public, anon, authenticated;
create trigger tournament_goal_ticker_capture after update on public.tournament_matches
for each row execute function goal_ticker_internal.capture();

-- No extra spectator request; this read is included only in the existing cached
-- public snapshot. All joins respect the existing public RLS and new policies.
create function public.get_public_goal_ticker_snapshot(p_tournament_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('settings',to_jsonb(s)-'tournament_id',
    'disabledFieldIds',coalesce((select jsonb_agg(f.field_id) from public.tournament_goal_ticker_fields f join public.tournament_fields tf on tf.id=f.field_id where tf.tournament_id=s.tournament_id and not f.enabled),'[]'::jsonb),
     'fieldOverrides',coalesce((select jsonb_object_agg(f.field_id,jsonb_build_object('sponsor_mode',f.sponsor_mode,'sponsor_ids',f.sponsor_ids)) from public.tournament_goal_ticker_fields f join public.tournament_fields tf on tf.id=f.field_id where tf.tournament_id=s.tournament_id and f.sponsor_mode is not null),'{}'::jsonb),
    'matches',coalesce((select jsonb_object_agg(e.match_id,e.events) from public.tournament_goal_ticker_events e join public.tournament_matches m on m.id=e.match_id where m.tournament_id=s.tournament_id and m.status in ('live','completed')),'{}'::jsonb))
  from public.tournament_goal_ticker_settings s where s.tournament_id=p_tournament_id and (s.animation or s.history)
    and exists(select 1 from public.tournaments t where t.id=s.tournament_id and t.live_published_at is not null);
$$;
revoke all on function public.get_public_goal_ticker_snapshot(uuid) from public;
grant execute on function public.get_public_goal_ticker_snapshot(uuid) to anon,authenticated;

-- Re-check the actual helper session and scope in the DB, not just in the UI.
create function public.helper_set_goal_ticker_field(p_session_hash text,p_field_id uuid,p_enabled boolean,p_sponsor_mode text,p_sponsor_ids uuid[])
returns boolean language plpgsql security definer set search_path='' as $$
declare ctx jsonb;
begin
  ctx:=public.resolve_helper_session(p_session_hash);
  if p_enabled is null or not (
    coalesce(ctx->>'field_id','')=p_field_id::text or coalesce(ctx->'field_ids','[]'::jsonb) ? p_field_id::text
  ) or not exists(select 1 from public.tournament_fields f join public.tournament_goal_ticker_settings s on s.tournament_id=f.tournament_id
      where f.id=p_field_id and f.tournament_id::text=ctx->>'tournament_id' and (s.animation or s.history)) then
    raise exception 'Field scope violation' using errcode='42501';
  end if;
  if p_sponsor_mode is not null and p_sponsor_mode not in ('main','fixed','rotate','none') then
    raise exception 'Invalid sponsor mode' using errcode='22023';
  end if;
  if p_sponsor_mode in ('fixed','rotate') then
    if coalesce(cardinality(p_sponsor_ids),0)=0 or cardinality(p_sponsor_ids)>32 or
      (p_sponsor_mode='fixed' and cardinality(p_sponsor_ids)<>1) or
      exists(select 1 from unnest(p_sponsor_ids) sp(id) where not exists(
        select 1 from public.tournament_partners tp join public.partners p on p.id=tp.partner_id
        where tp.tournament_id::text=ctx->>'tournament_id' and tp.partner_id=sp.id and tp.show_live and p.is_active
      )) then raise exception 'Invalid sponsor selection' using errcode='22023'; end if;
  else p_sponsor_ids:='{}'; end if;
  insert into public.tournament_goal_ticker_fields(field_id,enabled,sponsor_mode,sponsor_ids) values(p_field_id,p_enabled,p_sponsor_mode,p_sponsor_ids)
  on conflict(field_id) do update set enabled=excluded.enabled,sponsor_mode=excluded.sponsor_mode,sponsor_ids=excluded.sponsor_ids;
  return true;
end;
$$;
revoke all on function public.helper_set_goal_ticker_field(text,uuid,boolean,text,uuid[]) from public,anon,authenticated;
grant execute on function public.helper_set_goal_ticker_field(text,uuid,boolean,text,uuid[]) to service_role;
