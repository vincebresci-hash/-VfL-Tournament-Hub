-- Rollback SQL for U14 KO scheduled_at date correction (8 rows)
-- Restores pre-correction scheduled_at values exactly.
BEGIN;
UPDATE tournament_matches AS m SET scheduled_at = v.scheduled_at
FROM (VALUES
  ('0e4f672d-d2ed-49b6-ab30-0a540b46f582'::uuid, '2026-10-27T17:20:00+00:00'::timestamptz),
  ('4f8b2cb3-a451-4b00-bcc2-2608cc1d2fe7'::uuid, '2026-10-27T17:30:00+00:00'::timestamptz),
  ('62b551aa-875e-4714-ba68-efe042e93180'::uuid, '2026-10-27T17:40:00+00:00'::timestamptz),
  ('8470d975-64af-4356-bf4d-0ef10289c92b'::uuid, '2026-10-27T17:50:00+00:00'::timestamptz),
  ('1fb34916-3d9b-4849-8fc0-45405f21df20'::uuid, '2026-10-27T18:00:00+00:00'::timestamptz),
  ('bf1bb6fb-3c4f-4c27-aaab-82853f13c3d5'::uuid, '2026-10-27T18:10:00+00:00'::timestamptz),
  ('69386226-4193-44ea-82aa-ae53d9a85f05'::uuid, '2026-10-27T18:20:00+00:00'::timestamptz),
  ('59de03f4-d1f2-4226-8f76-1342eb842a2b'::uuid, '2026-10-27T18:30:00+00:00'::timestamptz)
) AS v(id, scheduled_at)
WHERE m.id = v.id
  AND m.tournament_id = '82971268-89d3-4f5d-8542-b1c591aa89e3'::uuid
  AND m.phase = 'knockout';
-- Expect: UPDATE 8
COMMIT;
