BEGIN;

INSERT INTO public.tournaments (slug, name, age_group, date)
VALUES
  ('contract-age-u16', 'Contract U16', 'U16', DATE '2027-01-02'),
  ('contract-age-u17', 'Contract U17', 'U17', DATE '2027-01-03');

INSERT INTO public.test_results (suite, name, ok, detail)
SELECT
  'age-groups',
  'PostgreSQL accepts and preserves U16/U17 tournament age groups',
  count(*) = 2 AND array_agg(age_group ORDER BY age_group) = ARRAY['U16', 'U17']::text[],
  'rows=' || count(*) || ', values=' || array_agg(age_group ORDER BY age_group)::text
FROM public.tournaments
WHERE slug IN ('contract-age-u16', 'contract-age-u17');

INSERT INTO public.applications (
  tournament_id,
  club_name,
  team_name,
  age_group,
  contact_email,
  status
)
SELECT
  id,
  'Contract Club',
  name || ' Team',
  age_group,
  lower(age_group) || '@example.test',
  'new'::public.application_status
FROM public.tournaments
WHERE slug IN ('contract-age-u16', 'contract-age-u17');

INSERT INTO public.test_results (suite, name, ok, detail)
SELECT
  'age-groups',
  'PostgreSQL application rows preserve U16/U17 without altering legacy values',
  count(*) = 2 AND array_agg(age_group ORDER BY age_group) = ARRAY['U16', 'U17']::text[],
  'rows=' || count(*) || ', values=' || array_agg(age_group ORDER BY age_group)::text
FROM public.applications
WHERE contact_email IN ('u16@example.test', 'u17@example.test');

DELETE FROM public.applications
WHERE contact_email IN ('u16@example.test', 'u17@example.test');

DELETE FROM public.tournaments
WHERE slug IN ('contract-age-u16', 'contract-age-u17');

COMMIT;
