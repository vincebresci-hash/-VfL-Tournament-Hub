SELECT
  t.name AS tournament_name,
  m.id,
  m.tournament_id,
  m.phase,
  m.round,
  m.home_application_id,
  m.away_application_id,
  m.home_external_team_id,
  m.away_external_team_id,
  m.home_seed,
  m.away_seed,
  m.next_match_id,
  m.next_match_slot,
  m.loser_next_match_id,
  m.loser_next_match_slot,
  m.status,
  m.sort_order,
  m.home_score,
  m.away_score,
  m.group_id,
  m.field_id,
  m.duration_minutes,
  m.decided_by,
  m.home_penalties,
  m.away_penalties,
  m.scheduled_at
FROM tournament_matches m
JOIN tournaments t ON t.id = m.tournament_id
WHERE m.tournament_id IN (
  '82971268-89d3-4f5d-8542-b1c591aa89e3',
  '0ef66a53-46e4-4bdc-a142-c50f81103f9d',
  '77199b57-7b98-402a-ae66-229a1f93dc76',
  'a6344690-3748-434a-9dfd-d2ebc6f235c8'
)
ORDER BY t.name, m.phase, m.sort_order;
