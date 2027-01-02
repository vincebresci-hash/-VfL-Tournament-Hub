-- Reject incomplete planned cohorts without broadening the existing helper ACL.
-- Safe rollout: run the disposable contract before applying this migration.
create or replace function vfl_helper_batch.start_matches_together(
  p_session_hash text, p_match_ids uuid[], p_expected_row_versions integer[]
) returns jsonb language plpgsql security definer set search_path='' as $$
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
  -- A browser/account JWT is never sufficient. This private boundary is
  -- called only via the backend service RPC, using its scoped helper session.
  if auth.uid() is not null then
    raise exception 'Backend helper session required' using errcode='42501';
  end if;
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
  -- All non-cancelled matches in the authorized phase/slot must be selected.
  -- This includes a match already started individually: never quietly start
  -- the remaining subset or rewrite its start time. A truly smaller KO slot
  -- or deliberately restricted helper token is still supported.
  if exists (
    select 1 from public.tournament_matches planned
    where planned.tournament_id=tid
      and planned.scheduled_at=slot and planned.phase=slot_phase
      and planned.status<>'cancelled'
      and public.helper_ctx_allows_field(ctx,planned.field_id)
      and not (planned.id=any(p_match_ids))
  ) then raise exception 'Incomplete simultaneous start cohort' using errcode='22023'; end if;
  -- Prevent a stale request from skipping an earlier scheduled slot on any
  -- granted field. Phase priority matches the existing next-match guard.
  if exists (
    select 1 from public.tournament_matches earlier
    where earlier.tournament_id=tid and earlier.status='scheduled'
      and public.helper_ctx_allows_field(ctx,earlier.field_id)
      and ((slot_phase='knockout' and earlier.phase<>'knockout')
        or (earlier.phase=slot_phase and earlier.scheduled_at<slot))
  ) then raise exception 'Incomplete simultaneous start cohort' using errcode='22023'; end if;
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
revoke all on function vfl_helper_batch.start_matches_together(text,uuid[],integer[]) from public,anon,authenticated,service_role;
grant execute on function vfl_helper_batch.start_matches_together(text,uuid[],integer[]) to service_role;

