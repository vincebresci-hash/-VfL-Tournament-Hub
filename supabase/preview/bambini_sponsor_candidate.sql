-- Bambini sponsor presentation, CANDIDATE. CI generates a migration using the
-- Supabase CLI and applies it ONLY to its disposable local stack.
-- No scores, schedule, goal ticker tables or existing helper tokens are changed.

create function public.bambini_sponsor_is_eligible(p_format text,p_age text,p_play text)
returns boolean language sql immutable security invoker set search_path='' as $$
  select case when p_format='bambini' then true when p_format='champions-league' then false
    else coalesce(p_age,'') ~* '\m(bambini|g-?jugend|minis?)\M'
      or coalesce(p_play,'') ~* '\m(bambini|kinderfestival|funino|ohne[[:space:]]+(ergebnisse?|wertung|tabelle))\M' end
$$;
revoke all on function public.bambini_sponsor_is_eligible(text,text,text) from public;
grant execute on function public.bambini_sponsor_is_eligible(text,text,text) to anon,authenticated,service_role;

create table public.tournament_bambini_sponsor_fields (
  field_id uuid primary key references public.tournament_fields(id) on delete cascade,
  enabled boolean not null default true,
  auto_start boolean not null default true,
  auto_half boolean not null default true,
  auto_break boolean not null default true,
  sponsor_id uuid references public.partners(id) on delete set null,
  manual_at timestamptz,
  manual_visible boolean not null default false
);
alter table public.tournament_bambini_sponsor_fields enable row level security;
revoke all on public.tournament_bambini_sponsor_fields from public,anon,authenticated;
grant select on public.tournament_bambini_sponsor_fields to anon,authenticated;
grant select,insert,update,delete on public.tournament_bambini_sponsor_fields to service_role;
create policy bambini_sponsor_published_read on public.tournament_bambini_sponsor_fields
  for select to anon,authenticated using (
    exists(select 1 from public.tournament_fields f join public.tournaments t on t.id=f.tournament_id
      where f.id=field_id and t.live_published_at is not null
      and public.bambini_sponsor_is_eligible(t.competition_format::text,t.age_group::text,t.play_format))
  );

-- All public output is presentation metadata only, via existing public RLS.
-- A NULL response is a fail-closed feature absence; defaults apply per field.
create function public.get_public_bambini_sponsor_snapshot(p_tournament_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('fields',coalesce((
    select jsonb_object_agg(f.id,jsonb_build_object(
      'enabled',coalesce(s.enabled,true),'autoStart',coalesce(s.auto_start,true),
      'autoHalf',coalesce(s.auto_half,true),'autoBreak',coalesce(s.auto_break,true),
      'sponsorId',s.sponsor_id,
      'manualAt',case when s.enabled and s.manual_visible and s.manual_at >= now()-interval '120 seconds' then s.manual_at else null end
    ))
    from public.tournament_fields f left join public.tournament_bambini_sponsor_fields s on s.field_id=f.id
    where f.tournament_id=t.id
  ),'{}'::jsonb))
  from public.tournaments t where t.id=p_tournament_id and t.live_published_at is not null
    and public.bambini_sponsor_is_eligible(t.competition_format::text,t.age_group::text,t.play_format)
$$;
revoke all on function public.get_public_bambini_sponsor_snapshot(uuid) from public,anon,authenticated;
grant execute on function public.get_public_bambini_sponsor_snapshot(uuid) to anon,authenticated;

-- Server-side service-role only, and independently re-check the real helper
-- session + field + tournament. No mutation can be called by a spectator.
create function public.helper_bambini_sponsor_scope(p_session_hash text,p_field_id uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare ctx jsonb; tid uuid;
begin
  ctx:=public.resolve_helper_session(p_session_hash);
  if ctx is null or ctx->>'tournament_id' is null or not (
    coalesce(ctx->>'field_id','')=p_field_id::text or coalesce(ctx->'field_ids','[]'::jsonb) ? p_field_id::text
  ) then raise exception 'Field scope violation' using errcode='42501'; end if;
  select f.tournament_id into tid from public.tournament_fields f join public.tournaments t on t.id=f.tournament_id
    where f.id=p_field_id and f.tournament_id::text=ctx->>'tournament_id'
      and public.bambini_sponsor_is_eligible(t.competition_format::text,t.age_group::text,t.play_format);
  if tid is null then raise exception 'Field scope violation' using errcode='42501'; end if;
  return tid;
end
$$;
revoke all on function public.helper_bambini_sponsor_scope(text,uuid) from public,anon,authenticated;
grant execute on function public.helper_bambini_sponsor_scope(text,uuid) to service_role;

create function public.helper_get_bambini_sponsor(p_session_hash text,p_field_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.tournament_bambini_sponsor_fields%rowtype;
begin
  perform public.helper_bambini_sponsor_scope(p_session_hash,p_field_id);
  select * into s from public.tournament_bambini_sponsor_fields where field_id=p_field_id;
  return jsonb_build_object('enabled',coalesce(s.enabled,true),'autoStart',coalesce(s.auto_start,true),
    'autoHalf',coalesce(s.auto_half,true),'autoBreak',coalesce(s.auto_break,true),'sponsorId',s.sponsor_id,'manualAt',s.manual_at);
end
$$;
revoke all on function public.helper_get_bambini_sponsor(text,uuid) from public,anon,authenticated;
grant execute on function public.helper_get_bambini_sponsor(text,uuid) to service_role;

create function public.helper_save_bambini_sponsor(p_session_hash text,p_field_id uuid,p_enabled boolean,
  p_auto_start boolean,p_auto_half boolean,p_auto_break boolean,p_sponsor_id uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare tid uuid;
begin
  tid:=public.helper_bambini_sponsor_scope(p_session_hash,p_field_id);
  if p_enabled is null or p_auto_start is null or p_auto_half is null or p_auto_break is null then
    raise exception 'Invalid settings' using errcode='22023'; end if;
  if p_sponsor_id is not null and not exists(
    select 1 from public.tournament_partners tp join public.partners p on p.id=tp.partner_id
      where tp.tournament_id=tid and tp.partner_id=p_sponsor_id and tp.show_live and p.is_active
  ) then raise exception 'Invalid sponsor selection' using errcode='22023'; end if;
  insert into public.tournament_bambini_sponsor_fields(field_id,enabled,auto_start,auto_half,auto_break,sponsor_id)
    values(p_field_id,p_enabled,p_auto_start,p_auto_half,p_auto_break,p_sponsor_id)
  on conflict(field_id) do update set enabled=excluded.enabled,auto_start=excluded.auto_start,
    auto_half=excluded.auto_half,auto_break=excluded.auto_break,sponsor_id=excluded.sponsor_id,
    manual_visible=case when excluded.enabled and tournament_bambini_sponsor_fields.sponsor_id is not distinct from excluded.sponsor_id
      then tournament_bambini_sponsor_fields.manual_visible else false end;
  return true;
end
$$;
revoke all on function public.helper_save_bambini_sponsor(text,uuid,boolean,boolean,boolean,boolean,uuid) from public,anon,authenticated;
grant execute on function public.helper_save_bambini_sponsor(text,uuid,boolean,boolean,boolean,boolean,uuid) to service_role;

create function public.helper_present_bambini_sponsor(p_session_hash text,p_field_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare tid uuid; s public.tournament_bambini_sponsor_fields%rowtype; stamp timestamptz;
begin
  tid:=public.helper_bambini_sponsor_scope(p_session_hash,p_field_id);
  if not exists(select 1 from public.tournaments t where t.id=tid and t.live_published_at is not null)
    then return jsonb_build_object('ok',false,'reason','unpublished'); end if;
  insert into public.tournament_bambini_sponsor_fields(field_id) values(p_field_id) on conflict do nothing;
  select * into s from public.tournament_bambini_sponsor_fields where field_id=p_field_id for update;
  if not s.enabled then return jsonb_build_object('ok',false,'reason','disabled'); end if;
  stamp:=clock_timestamp();
  if s.manual_at is not null and stamp-s.manual_at < interval '15 seconds' then
    return jsonb_build_object('ok',false,'reason','cooldown'); end if;
  if not exists(select 1 from public.tournament_partners tp join public.partners p on p.id=tp.partner_id
    where tp.tournament_id=tid and tp.show_live and p.is_active
      and (tp.partner_id=s.sponsor_id or (s.sponsor_id is null and tp.role='main')))
    then return jsonb_build_object('ok',false,'reason','no_sponsor'); end if;
  update public.tournament_bambini_sponsor_fields set manual_at=stamp,manual_visible=true where field_id=p_field_id;
  return jsonb_build_object('ok',true,'manualAt',stamp);
end
$$;
revoke all on function public.helper_present_bambini_sponsor(text,uuid) from public,anon,authenticated;
grant execute on function public.helper_present_bambini_sponsor(text,uuid) to service_role;
