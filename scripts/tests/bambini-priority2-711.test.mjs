/**
 * Release 7.1.1 Hotfix — Bambini Priority 2 (isolated, no DB writes).
 * Clock controls, public live, PDF, scoring guards, legacy config, mode switch, persist wiring.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  computeMatchCountdown,
  formatCountdown,
} from "../../src/lib/control/match-countdown.ts";
import { buildControlHqModel } from "../../src/lib/control/control-hq-model.ts";
import { decidePersistenceGuard } from "../../src/lib/schedule/competition-format-guard.ts";
import {
  parseCompetitionFormat,
  resolveStoredCompetitionTopology,
} from "../../src/lib/schedule/competition-config.ts";
import {
  pdfLayoutShowsStandings,
  planPdfPagination,
  resolvePdfLayout,
} from "../../src/lib/schedule/pdf-layout.ts";
import { canRegenerateGroupSchedule } from "../../src/lib/schedule/plan-preview.ts";
import {
  isBambiniWithoutScoring,
  resolveTournamentMode,
  tournamentNavigationModel,
  tournamentScoringEnabled,
} from "../../src/lib/schedule/tournament-navigation.ts";

const read = (rel) =>
  readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");

const GROUP_ID = "11111111-1111-4111-8111-111111111111";

test("live clock: start, pause, resume and overtime reuse shared countdown (Bambini-safe)", () => {
  const T0 = Date.parse("2026-12-07T09:00:00.000Z");
  const at = (mins) => new Date(T0 + mins * 60_000).toISOString();

  const running = computeMatchCountdown(
    { actualStartedAt: at(0), durationMinutes: 8, pauseTotalSeconds: 0, pausedAt: null },
    T0 + 2 * 60_000,
  );
  assert.equal(running.state, "running");
  assert.equal(formatCountdown(running), "06:00");

  const paused = computeMatchCountdown(
    {
      actualStartedAt: at(0),
      durationMinutes: 8,
      pauseTotalSeconds: 0,
      pausedAt: at(3),
    },
    T0 + 5 * 60_000,
  );
  assert.equal(paused.state, "paused");
  assert.equal(paused.remainingSeconds, 5 * 60);

  const resumed = computeMatchCountdown(
    {
      actualStartedAt: at(0),
      durationMinutes: 8,
      pauseTotalSeconds: 120,
      pausedAt: null,
    },
    T0 + 8 * 60_000,
  );
  assert.equal(resumed.state, "running");
  assert.equal(resumed.remainingSeconds, 2 * 60);

  const overtime = computeMatchCountdown(
    { actualStartedAt: at(0), durationMinutes: 8, pauseTotalSeconds: 0, pausedAt: null },
    T0 + 10 * 60_000,
  );
  assert.equal(overtime.state, "overtime");
  assert.equal(formatCountdown(overtime), "+02:00");

  const helperActions = read("src/lib/db/helper-live-actions.ts");
  const adminLive = read("src/lib/db/admin-live-actions.ts");
  const quick = read("src/components/admin/control/TournamentQuickControl.tsx");
  const helperBoard = read("src/components/helper/HelperFieldBoard.tsx");
  const liveColumnsMigration = read(
    "supabase/migrations/20261206120000_release_7_1_match_live_control.sql",
  );
  const adminLiveMigration = read(
    "supabase/migrations/20261206124000_release_7_1_admin_live_control.sql",
  );
  const helperMigration = read(
    "supabase/migrations/20261206121000_release_7_1_helper_tokens.sql",
  );

  assert.match(helperActions, /helperStartMatchAction/);
  assert.match(helperActions, /helper_pause_resume_match/);
  assert.match(helperActions, /helper_finish_match/);
  assert.match(helperActions, /helperTournamentScoringEnabled/);
  assert.doesNotMatch(
    helperActions.slice(helperActions.indexOf("helperFinishMatchAction")),
    /helperTournamentScoringEnabled/,
    "finish match is not blocked by scoring gate (clock-only end for Bambini)",
  );

  assert.match(adminLive, /admin_start_match/);
  assert.match(adminLive, /admin_pause_resume_match/);
  assert.match(adminLive, /assertAdminScoringAllowed/);
  const adminStartBody = adminLive.slice(
    adminLive.indexOf("export async function adminStartMatchAction"),
    adminLive.indexOf("export async function adminPauseResumeMatchAction"),
  );
  const adminPauseBody = adminLive.slice(
    adminLive.indexOf("export async function adminPauseResumeMatchAction"),
    adminLive.indexOf("export async function adminSetLiveScoreAction"),
  );
  assert.doesNotMatch(adminStartBody, /assertAdminScoringAllowed/);
  assert.doesNotMatch(adminPauseBody, /assertAdminScoringAllowed/);

  assert.match(quick, /Spiel starten/);
  assert.match(quick, /Pause/);
  assert.match(quick, /Fortsetzen/);
  assert.match(quick, /active && scoringEnabled \?/);
  assert.match(helperBoard, /helperPauseResumeAction/);
  assert.match(helperBoard, /Spiel beenden/);
  assert.match(helperBoard, /MatchCountdown/);

  assert.match(liveColumnsMigration, /paused_at/);
  assert.match(liveColumnsMigration, /pause_total_seconds/);
  assert.match(adminLiveMigration, /admin_start_match/);
  assert.match(adminLiveMigration, /admin_pause_resume_match/);
  assert.match(helperMigration, /helper_start_match/);
  assert.match(helperMigration, /helper_pause_resume_match/);
});

test("public live hides scores, tables and KO for Bambini / no-scoring", () => {
  for (const sample of [
    { competitionFormat: "bambini", ageGroup: "U8", playFormat: null },
    {
      competitionFormat: null,
      ageGroup: "Bambini",
      playFormat: null,
    },
    {
      competitionFormat: "round-robin",
      ageGroup: "F-Jugend",
      playFormat: "Kinderfestival ohne Ergebnisse",
    },
  ]) {
    assert.equal(tournamentScoringEnabled(sample), false, JSON.stringify(sample));
  }

  const nav = tournamentNavigationModel({ mode: "bambini-no-scoring" });
  assert.equal(nav.showTable, false);
  assert.equal(nav.showKnockout, false);
  assert.equal(nav.showResults, false);
  assert.equal(nav.showLive, true);

  const liveView = read("src/components/live/LivePageView.tsx");
  const liveCard = read("src/components/live/LiveMatchCard.tsx");
  assert.match(liveView, /hideScores/);
  assert.match(liveView, /tournamentScoringEnabled/);
  assert.match(liveView, /show: !hideScores && groups/);
  assert.match(liveView, /show: !hideScores && hasKnockout/);
  assert.match(liveCard, /hideScore \? "VS"/);
  assert.match(liveCard, /LiveMatchClock/);
});

test("PDF Bambini: no result cells, standings, KO or placements bands", () => {
  assert.equal(
    resolvePdfLayout({
      competitionFormat: "bambini",
      groupCount: 2,
      fieldCount: 1,
      ageGroup: "U8",
    }),
    "bambini",
  );
  assert.equal(pdfLayoutShowsStandings("bambini"), false);

  const plan = planPdfPagination({
    layout: "bambini",
    participantCount: 8,
    leagueMatchCount: 12,
    knockoutMatchCount: 0,
    fieldCount: 1,
    hasStandings: false,
  });
  assert.equal(plan.forceKnockoutPage, false);
  assert.equal(plan.secondaryPageStartsAt, null);
  assert.equal(plan.tertiaryBracketPage, false);
  assert.equal(plan.expectedMinPages, 1);

  const doc = read("src/components/admin/SchedulePdfDocument.tsx");
  const pdfPage = read("src/app/admin/turniere/[id]/spielplan/pdf/page.tsx");
  assert.match(doc, /showResult=\{props\.layout !== "bambini"\}/);
  assert.match(doc, /props\.layout !== "bambini" && props\.knockout/);
  assert.match(doc, /pdf-layout-bambini/);
  assert.match(pdfPage, /pdfLayoutShowsStandings\(layout\)/);
  assert.match(pdfPage, /input\.layout === "bambini"/);
  assert.doesNotMatch(
    doc,
    /layout === "bambini"[\s\S]{0,400}StandingsTable/,
    "Bambini branch does not inject standings tables",
  );
});

test("server/API scoring mutations reject Bambini (admin, helper, schedule)", () => {
  assert.equal(
    tournamentScoringEnabled({
      competitionFormat: "bambini",
      ageGroup: "U13",
      playFormat: null,
    }),
    false,
  );
  assert.ok(parseCompetitionFormat("bambini").ok);

  const scheduleActions = read("src/lib/db/schedule-actions.ts");
  const adminLive = read("src/lib/db/admin-live-actions.ts");
  const helperActions = read("src/lib/db/helper-live-actions.ts");

  assert.match(scheduleActions, /assertTournamentAllowsScoring/);
  assert.match(scheduleActions, /saveMatchResultAction/);
  assert.match(
    scheduleActions,
    /In diesem Bambini-\/Kinderfestival-Modus sind keine Ergebniswertungen erlaubt/,
  );
  assert.match(adminLive, /assertAdminScoringAllowed/);
  assert.match(adminLive, /adminSetLiveScoreAction/);
  assert.match(adminLive, /adminFinishLiveMatchAction/);
  assert.match(helperActions, /code: HelperActionCode[\s\S]*"bambini"/);
  assert.match(helperActions, /Bei diesem Turnier wird kein Ergebnis erfasst/);
  assert.match(helperActions, /helperResetLiveMatchAction/);
  assert.doesNotMatch(
    helperActions,
    /helperResetLiveMatchAction[\s\S]{0,800}helperTournamentScoringEnabled/,
    "helper live reset must not gate on scoring (Bambini-safe)",
  );
});

test("legacy Bambini: null format + age/playFormat regex (stored CL never demoted)", () => {
  assert.ok(isBambiniWithoutScoring({ ageGroup: "G-Jugend" }));
  assert.ok(isBambiniWithoutScoring({ playFormat: "Funino 3:3" }));
  assert.ok(isBambiniWithoutScoring({ playFormat: "Turnier ohne Tabelle" }));
  assert.ok(!isBambiniWithoutScoring({ ageGroup: "U15", playFormat: "7 gegen 7" }));

  assert.equal(
    resolveTournamentMode({
      competitionFormat: null,
      groupCount: 0,
      ageGroup: null,
      playFormat: "Kinderfestival ohne Wertung",
    }),
    "bambini-no-scoring",
  );
  assert.equal(
    resolveTournamentMode({
      competitionFormat: "champions-league",
      groupCount: 1,
      playFormat: "Bambini",
    }),
    "champions-league",
  );

  const topology = resolveStoredCompetitionTopology({
    competitionFormat: "bambini",
    groupCount: 2,
  });
  assert.equal(topology.ok, true);
  if (topology.ok) {
    assert.equal(topology.effectiveMode, "bambini");
    assert.equal(topology.state, "explicit-bambini");
  }
});

test("mode switch guards: CL blocked; existing results block replace", () => {
  const clBlock = decidePersistenceGuard({
    previewMode: "round-robin",
    groupKeys: [GROUP_ID],
    formatRead: { status: "ok", competitionFormat: "champions-league" },
    groupCount: 1,
    knownGroupIds: [GROUP_ID],
    persistCompetitionFormat: "bambini",
  });
  assert.equal(clBlock.allowDelete, false);
  assert.equal(clBlock.code, "BAMBINI_DRAFT_BLOCKED_BY_CHAMPIONS_LEAGUE");

  const withResults = canRegenerateGroupSchedule({
    tournamentStatus: "published",
    groupCount: 1,
    matches: [{ phase: "group", status: "completed", homeScore: 1, awayScore: 0 }],
  });
  assert.equal(withResults.decision, "blocked");
  assert.equal(withResults.state, "RESULTS_EXIST");

  const emptySchedule = canRegenerateGroupSchedule({
    tournamentStatus: "published",
    groupCount: 1,
    matches: [{ phase: "group", status: "scheduled", homeScore: null, awayScore: null }],
  });
  assert.equal(emptySchedule.decision, "allowedWithConfirmation");

  const persist = read("src/lib/db/plan-schedule-persist.ts");
  assert.match(persist, /persistCompetitionFormat === "bambini"/);
  assert.match(persist, /\.eq\("phase",\s*"knockout"\)/);
  assert.match(persist, /competition_format:\s*"bambini"/);
  assert.doesNotMatch(
    persist.slice(persist.indexOf('competition_format: "bambini"')),
    /match_duration_minutes/,
    "Bambini takeover does not rewrite timing columns",
  );
});

test("HQ model: Bambini keeps field clock but disables scoring UI", () => {
  const hq = buildControlHqModel({
    tournamentId: "t1",
    mode: "bambini-no-scoring",
    teamLabels: { a1: "Rot", a2: "Blau" },
    fields: [
      { id: "f1", tournamentId: "t1", name: "Platz 1", sortOrder: 0 },
    ],
    matches: [
      {
        id: "m-live",
        tournamentId: "t1",
        groupId: "g1",
        fieldId: "f1",
        homeApplicationId: "a1",
        awayApplicationId: "a2",
        scheduledAt: "2026-12-07T09:00:00.000Z",
        actualStartedAt: "2026-12-07T09:00:00.000Z",
        durationMinutes: 8,
        homeScore: null,
        awayScore: null,
        status: "live",
        phase: "group",
        sortOrder: 1,
        round: null,
        nextMatchId: null,
        nextMatchSlot: null,
        loserNextMatchId: null,
        loserNextMatchSlot: null,
        decidedBy: "regular",
        homePenalties: null,
        awayPenalties: null,
      },
    ],
  });
  assert.equal(hq.scoringEnabled, false);
  assert.equal(hq.fields[0]?.current?.status, "live");
  assert.equal(hq.fields[0]?.current?.officialScore, null);
});