-- Isolated one-field pilot; no triggers or writes on scoring/clock/KO tables.
create table public.match_center_pilot_fields (
  field_id uuid primary key references public.tournament_fields(id) on delete cascade,
  enabled boolean not null default false
);
create table public.match_center_pilot_events (
  id uuid primary key,
  match_id uuid not null references public.tournament_matches(id) on delete cascade,
  match_started_at timestamptz not null,
  side text not null check (side in ('home','away')),
  kind text not null check (kind in ('chance','big_chance','corner','free_kick')),
  recorded_at timestamptz not null default clock_timestamp()
);
create index match_center_pilot_events_match_idx on public.match_center_pilot_events(match_id,match_started_at,recorded_at,id);
alter table public.match_center_pilot_fields enable row level security;
alter table public.match_center_pilot_events enable row level security;
revoke all on public.match_center_pilot_fields,public.match_center_pilot_events from public,anon,authenticated;
grant select,insert,update,delete on public.match_center_pilot_fields,public.match_center_pilot_events to service_role;

-- The real pilot is initially OFF. Never provision another tournament or a multi-field cup.
insert into public.match_center_pilot_fields(field_id)
select f.id from public.tournament_fields f join public.tournaments t on t.id=f.tournament_id
where t.id='77199b57-7b98-402a-ae66-229a1f93dc76' and t.date='2026-12-30'
  and (select count(*) from public.tournament_fields x where x.tournament_id=t.id)=1;

create function public.match_center_field_valid(p_field_id uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select exists(
    select 1 from public.match_center_pilot_fields c
    join public.tournament_fields f on f.id=c.field_id
    join public.tournaments t on t.id=f.tournament_id
    where c.field_id=p_field_id and t.id='77199b57-7b98-402a-ae66-229a1f93dc76'
      and t.date='2026-12-30' and t.archived_at is null and t.lifecycle_state<>'completed'
      and now()<'2026-12-30 19:30:00+00'::timestamptz
      and (select count(*) from public.tournament_fields x where x.tournament_id=t.id)=1
  );
$$;

create function public.match_center_field_snapshot(p_field_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('enabled',c.enabled,'fieldId',c.field_id,'matchId',m.id,'startedAt',m.actual_started_at,'events',
    coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'side',e.side,'kind',e.kind,'recordedAt',e.recorded_at)
      order by e.recorded_at,e.id) from public.match_center_pilot_events e
      where c.enabled and e.match_id=m.id and e.match_started_at=m.actual_started_at),'[]'::jsonb))
  from public.match_center_pilot_fields c
  left join lateral (select x.id,x.actual_started_at from public.tournament_matches x
     where x.field_id=c.field_id and x.status='live' and x.actual_started_at is not null
     order by x.id limit 1) m on true
  where c.field_id=p_field_id and public.match_center_field_valid(c.field_id);
$$;

create function public.match_center_public_snapshot(p_tournament_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select public.match_center_field_snapshot(c.field_id)
  from public.match_center_pilot_fields c
  join public.tournament_fields f on f.id=c.field_id
  join public.tournaments t on t.id=f.tournament_id
  where t.id=p_tournament_id and c.enabled and t.live_published_at is not null
    and public.match_center_field_valid(c.field_id);
$$;

create function public.match_center_helper_scope(p_session_hash text,p_field_id uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare ctx jsonb;
begin
  if not public.match_center_field_valid(p_field_id) then return false; end if;
  ctx:=public.resolve_helper_session(p_session_hash);
  return coalesce(ctx->>'tournament_id','')='77199b57-7b98-402a-ae66-229a1f93dc76'
    and (coalesce(ctx->>'field_id','')=p_field_id::text or coalesce(ctx->'field_ids','[]'::jsonb) ? p_field_id::text);
end;
$$;

create function public.match_center_helper_snapshot(p_session_hash text,p_field_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
  if not public.match_center_helper_scope(p_session_hash,p_field_id) then return null; end if;
  return public.match_center_field_snapshot(p_field_id);
end;
$$;

create function public.match_center_helper_action(p_session_hash text,p_field_id uuid,p_match_id uuid,p_expected_started_at timestamptz,p_operation text,p_event_id uuid,p_kind text,p_side text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare cfg public.match_center_pilot_fields%rowtype;
declare m public.tournament_matches%rowtype;
declare latest uuid;
begin
  if not public.match_center_helper_scope(p_session_hash,p_field_id) then
    raise exception 'Pilot scope violation' using errcode='42501';
  end if;
  -- Serialize only optional scene writes, never modify the scoring row/version.
  select * into cfg from public.match_center_pilot_fields where field_id=p_field_id for update;
  if not found or not public.match_center_field_valid(p_field_id) then
    raise exception 'Pilot expired' using errcode='42501';
  end if;
  if p_operation in ('enable','disable') then
    update public.match_center_pilot_fields set enabled=(p_operation='enable') where field_id=p_field_id;
    return public.match_center_field_snapshot(p_field_id);
  end if;
  select * into m from public.tournament_matches where id=p_match_id and field_id=p_field_id
    and tournament_id='77199b57-7b98-402a-ae66-229a1f93dc76'
    and status='live' and actual_started_at is not null and actual_started_at=p_expected_started_at;
  if not found then raise exception 'No live match' using errcode='22023'; end if;
  if p_operation='add' then
    if not cfg.enabled or m.paused_at is not null or p_event_id is null or p_kind is null or p_side is null
       or p_kind not in ('chance','big_chance','corner','free_kick') or p_side not in ('home','away') then
      raise exception 'Invalid scene' using errcode='22023';
    end if;
    if exists(select 1 from public.match_center_pilot_events e where e.id=p_event_id and e.match_id=m.id
       and e.match_started_at=m.actual_started_at and e.kind=p_kind and e.side=p_side) then
      return public.match_center_field_snapshot(p_field_id);
    end if;
    if (select count(*) from public.match_center_pilot_events e where e.match_id=m.id and e.match_started_at=m.actual_started_at)>=80 then
      raise exception 'Scene limit' using errcode='22023';
    end if;
    if exists(select 1 from public.match_center_pilot_events e where e.match_id=m.id and e.match_started_at=m.actual_started_at
       and e.recorded_at>clock_timestamp()-interval '400 milliseconds') then
      raise exception 'Scene cooldown' using errcode='22023';
    end if;
    insert into public.match_center_pilot_events(id,match_id,match_started_at,side,kind)
      values(p_event_id,m.id,m.actual_started_at,p_side,p_kind);
  elsif p_operation='undo' then
    if not cfg.enabled or p_event_id is null then raise exception 'Invalid undo' using errcode='22023'; end if;
    select id into latest from public.match_center_pilot_events where match_id=m.id and match_started_at=m.actual_started_at
      order by recorded_at desc,id desc limit 1;
    if latest is distinct from p_event_id then raise exception 'Scene changed' using errcode='22023'; end if;
    delete from public.match_center_pilot_events where id=p_event_id and match_id=m.id and match_started_at=m.actual_started_at;
  else
    raise exception 'Invalid operation' using errcode='22023';
  end if;
  return public.match_center_field_snapshot(p_field_id);
end;
$$;

revoke all on function public.match_center_field_valid(uuid),public.match_center_field_snapshot(uuid),
  public.match_center_public_snapshot(uuid),public.match_center_helper_scope(text,uuid),
  public.match_center_helper_snapshot(text,uuid),public.match_center_helper_action(text,uuid,uuid,timestamptz,text,uuid,text,text)
  from public,anon,authenticated;
grant execute on function public.match_center_field_valid(uuid),public.match_center_field_snapshot(uuid),
  public.match_center_public_snapshot(uuid),public.match_center_helper_scope(text,uuid),
  public.match_center_helper_snapshot(text,uuid),public.match_center_helper_action(text,uuid,uuid,timestamptz,text,uuid,text,text)
  to service_role;
