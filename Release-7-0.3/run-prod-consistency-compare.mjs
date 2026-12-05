/**
 * READ-ONLY local comparison of old vs fixed KO consistency against fetched prod data.
 * No DB writes. No schedule regeneration.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { assessScheduleConsistency } from "../src/lib/schedule/schedule-consistency.ts";

function loadJson(path) {
  const raw = readFileSync(path, "utf8");
  // Strip npm warn lines that may precede JSON when piped on Windows.
  const start = raw.indexOf("{");
  return JSON.parse(raw.slice(start));
}

function oldKnockoutIssues(matches) {
  const knockout = matches.filter((m) => m.phase === "knockout");
  const issues = [];
  for (const match of knockout) {
    const hasRef = Boolean(
      match.homeApplicationId ??
        match.homeExternalTeamId ??
        match.awayApplicationId ??
        match.awayExternalTeamId,
    );
    const hasSeed = Boolean(match.homeSeed || match.awaySeed);
    if (!hasRef && !hasSeed) {
      issues.push(match.id);
    }
  }
  return issues;
}

const matchesPayload = loadJson(new URL("./prod-matches-raw.json", import.meta.url));
const participantsPayload = loadJson(new URL("./prod-participants-raw.json", import.meta.url));
const externalPayload = loadJson(new URL("./prod-external-raw.json", import.meta.url));

const TOURNAMENTS = {
  "a6344690-3748-434a-9dfd-d2ebc6f235c8": "U12",
  "82971268-89d3-4f5d-8542-b1c591aa89e3": "U14",
  "0ef66a53-46e4-4bdc-a142-c50f81103f9d": "U15",
  "77199b57-7b98-402a-ae66-229a1f93dc76": "U16/U17",
};

const EXPECTED_OLD = { U12: 8, U14: 4, U15: 4, "U16/U17": 4 };

function mapMatch(row) {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    groupId: row.group_id,
    fieldId: row.field_id,
    homeApplicationId: row.home_application_id,
    awayApplicationId: row.away_application_id,
    homeExternalTeamId: row.home_external_team_id,
    awayExternalTeamId: row.away_external_team_id,
    scheduledAt: row.scheduled_at,
    durationMinutes: row.duration_minutes ?? 12,
    homeScore: row.home_score,
    awayScore: row.away_score,
    status: row.status ?? "scheduled",
    phase: row.phase,
    sortOrder: row.sort_order ?? 0,
    round: row.round,
    homeSeed: row.home_seed,
    awaySeed: row.away_seed,
    nextMatchId: row.next_match_id,
    nextMatchSlot: row.next_match_slot,
    loserNextMatchId: row.loser_next_match_id,
    loserNextMatchSlot: row.loser_next_match_slot,
    decidedBy: row.decided_by ?? "regular",
    homePenalties: row.home_penalties,
    awayPenalties: row.away_penalties,
  };
}

const allMatches = (matchesPayload.rows ?? []).map(mapMatch);
const report = [];

for (const [tournamentId, label] of Object.entries(TOURNAMENTS)) {
  const matches = allMatches.filter((m) => m.tournamentId === tournamentId);
  const participantRows = (participantsPayload.rows ?? []).filter(
    (r) => r.tournament_id === tournamentId && r.application_id,
  );
  const externalRows = (externalPayload.rows ?? []).filter(
    (r) => r.tournament_id === tournamentId,
  );
  const meta = (participantsPayload.rows ?? []).find((r) => r.tournament_id === tournamentId);
  const participants = [
    ...participantRows.map((r) => ({
      id: `application:${r.application_id}`,
      applicationId: r.application_id,
    })),
    ...externalRows.map((r) => ({
      id: `external:${r.external_team_id}`,
      externalTeamId: r.external_team_id,
    })),
  ];
  // Dedupe participants by id
  const byId = new Map(participants.map((p) => [p.id, p]));
  const uniqueParticipants = [...byId.values()];

  const oldIssues = oldKnockoutIssues(matches);
  const summary = assessScheduleConsistency({
    participants: uniqueParticipants,
    matches,
    competitionFormat: meta?.competition_format ?? "champions-league",
    leagueMatchesPerTeam: meta?.league_matches_per_team ?? null,
  });

  const koMatches = matches.filter((m) => m.phase === "knockout");
  const entry = {
    label,
    tournamentId,
    competitionFormat: meta?.competition_format ?? null,
    leagueMatchesPerTeam: meta?.league_matches_per_team ?? null,
    knockoutCutoff: meta?.knockout_cutoff ?? null,
    participantCount: uniqueParticipants.length,
    matchCount: matches.length,
    knockoutMatchCount: koMatches.length,
    oldKnockoutIssueCount: oldIssues.length,
    expectedOldKnockoutIssueCount: EXPECTED_OLD[label],
    newKnockoutIssueCount: summary.knockoutIssues.length,
    newKnockoutIssueIds: summary.knockoutIssues,
    warnings: summary.warnings,
    okIgnoringLeague: summary.knockoutIssues.length === 0,
    fpCleared:
      oldIssues.length === EXPECTED_OLD[label] && summary.knockoutIssues.length === 0,
  };
  report.push(entry);
  console.log(
    `${label}: old KO issues ${oldIssues.length} (expected ${EXPECTED_OLD[label]}) → new ${summary.knockoutIssues.length}; league warnings=${summary.warnings.filter((w) => !w.includes("Endrunde")).length}`,
  );
}

writeFileSync(
  new URL("./PROD-KO-CONSISTENCY-COMPARE.json", import.meta.url),
  JSON.stringify({ generatedAt: new Date().toISOString(), readOnly: true, report }, null, 2),
);

const allCleared = report.every((r) => r.newKnockoutIssueCount === 0);
const expectedOldMatched = report.every(
  (r) => r.oldKnockoutIssueCount === r.expectedOldKnockoutIssueCount,
);
console.log(
  JSON.stringify(
    {
      allNewKoClean: allCleared,
      expectedOldFpMatched: expectedOldMatched,
      matrix: report.map((r) => ({
        label: r.label,
        old: r.oldKnockoutIssueCount,
        expectedOld: r.expectedOldKnockoutIssueCount,
        neu: r.newKnockoutIssueCount,
      })),
    },
    null,
    2,
  ),
);
if (!allCleared || !expectedOldMatched) {
  process.exitCode = 1;
}
