-- Read-only U9 morning detail. No writes.
SELECT json_build_object(
  'tournament', (
    SELECT json_build_object(
      'id', id,
      'name', name,
      'date', date::text,
      'status', status::text
    )
    FROM public.tournaments
    WHERE id = '5ab1c30f-b7e8-4087-bd64-0b1ba6917960'
  ),
  'completed', (
    SELECT json_agg(json_build_object(
      'sort_order', sort_order,
      'kickoff_berlin', to_char(scheduled_at AT TIME ZONE 'Europe/Berlin', 'YYYY-MM-DD HH24:MI'),
      'duration_minutes', duration_minutes,
      'status', status,
      'home_score', home_score,
      'away_score', away_score,
      'actual_started_at', actual_started_at,
      'actual_ended_at', actual_ended_at
    ) ORDER BY sort_order)
    FROM public.tournament_matches
    WHERE tournament_id = '5ab1c30f-b7e8-4087-bd64-0b1ba6917960'
      AND status = 'completed'
  ),
  'duration_counts', (
    SELECT json_agg(json_build_object('duration_minutes', duration_minutes, 'n', n) ORDER BY duration_minutes)
    FROM (
      SELECT duration_minutes, count(*) AS n
      FROM public.tournament_matches
      WHERE tournament_id = '5ab1c30f-b7e8-4087-bd64-0b1ba6917960'
      GROUP BY duration_minutes
    ) d
  ),
  'u15', (
    SELECT json_build_object(
      'match_count', count(*),
      'scheduled', count(*) FILTER (WHERE status = 'scheduled'),
      'completed', count(*) FILTER (WHERE status = 'completed'),
      'min_duration', min(duration_minutes),
      'max_duration', max(duration_minutes)
    )
    FROM public.tournament_matches
    WHERE tournament_id = '0ef66a53-46e4-4bdc-a142-c50f81103f9d'
  )
);
