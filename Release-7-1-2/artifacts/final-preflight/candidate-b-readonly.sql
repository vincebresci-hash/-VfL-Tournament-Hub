-- Read-only Candidate B preflight. No writes.
SELECT json_build_object(
  'migration_tip', (
    SELECT version FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 1
  ),
  'has_atomic_ops', to_regprocedure('public.apply_knockout_control_writes(uuid,jsonb)') IS NOT NULL,
  'has_helper_assign', to_regprocedure('public.helper_assign_knockout_participants(text,uuid,integer,uuid,uuid,uuid,uuid)') IS NOT NULL,
  'live_or_paused', (
    SELECT count(*) FROM public.tournament_matches
    WHERE status = 'live' OR paused_at IS NOT NULL
  ),
  'tournaments', (
    SELECT json_agg(row_to_json(t) ORDER BY t.name)
    FROM (
      SELECT
        tr.id,
        tr.name,
        tr.slug,
        tr.date::text AS date,
        tr.status::text AS status,
        tr.minimum_rest_minutes,
        (SELECT count(*) FROM public.tournament_matches m WHERE m.tournament_id = tr.id) AS match_count,
        (SELECT count(*) FROM public.tournament_matches m WHERE m.tournament_id = tr.id AND m.status = 'scheduled') AS scheduled_count,
        (SELECT count(DISTINCT m.duration_minutes) FROM public.tournament_matches m WHERE m.tournament_id = tr.id) AS duration_variants,
        (SELECT min(m.duration_minutes) FROM public.tournament_matches m WHERE m.tournament_id = tr.id) AS min_duration,
        (SELECT max(m.duration_minutes) FROM public.tournament_matches m WHERE m.tournament_id = tr.id) AS max_duration,
        (SELECT json_agg(json_build_object(
            'sort_order', m.sort_order,
            'kickoff_berlin', to_char(m.scheduled_at AT TIME ZONE 'Europe/Berlin', 'HH24:MI'),
            'duration_minutes', m.duration_minutes,
            'status', m.status,
            'phase', m.phase
          ) ORDER BY m.scheduled_at, m.sort_order)
         FROM public.tournament_matches m
         WHERE m.tournament_id = tr.id
        ) AS matches
      FROM public.tournaments tr
      WHERE tr.archived_at IS NULL
        AND tr.date = DATE '2026-12-27'
    ) t
  )
);
