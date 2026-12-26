-- Read-only tournament settings for 2026-12-27. No writes.
SELECT json_agg(json_build_object(
  'id', id,
  'name', name,
  'date', date::text,
  'status', status::text,
  'match_duration_minutes', match_duration_minutes,
  'break_minutes', break_minutes,
  'minimum_rest_minutes', minimum_rest_minutes,
  'competition_format', competition_format
) ORDER BY name)
FROM public.tournaments
WHERE date = DATE '2026-12-27'
  AND archived_at IS NULL;
