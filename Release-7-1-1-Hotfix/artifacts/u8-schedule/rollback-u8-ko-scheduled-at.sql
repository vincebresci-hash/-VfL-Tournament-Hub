-- Rollback SQL for U8 afternoon KO scheduled_at correction (4 rows)
BEGIN;
UPDATE tournament_matches AS m SET scheduled_at = v.scheduled_at
FROM (VALUES
  ('1bd1122f-0d65-4755-8c64-51b574fcc4b3'::uuid, '2026-12-28T11:15:00+00:00'::timestamptz),
  ('11bdd5ed-3fd4-48e2-9852-c0c70fc6c023'::uuid, '2026-12-28T11:25:00+00:00'::timestamptz),
  ('07f32082-83c7-4d7f-8ed7-8ec08e195d4c'::uuid, '2026-12-28T11:35:00+00:00'::timestamptz),
  ('0d32c411-859d-4f7a-b2c4-b72f167a4a42'::uuid, '2026-12-28T11:45:00+00:00'::timestamptz)
) AS v(id, scheduled_at)
WHERE m.id = v.id AND m.tournament_id = '6d4914a0-4b09-480d-8932-81f41a5ef9a1'::uuid AND m.phase = 'knockout';
-- Expect: UPDATE 4
COMMIT;
