import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const TOURNAMENT_ID = "82971268-89d3-4f5d-8542-b1c591aa89e3";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const index = line.indexOf("=");
      let value = line.slice(index + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      return [line.slice(0, index), value];
    }),
);

const sb = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL,
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: false } },
);

const { data: tournament, error: tErr } = await sb
  .from("tournaments")
  .select("id, name, slug, date, start_time, competition_format, status")
  .eq("id", TOURNAMENT_ID)
  .maybeSingle();

if (tErr || !tournament) {
  console.log(JSON.stringify({ status: "STOP", reason: "tournament", error: tErr?.message }));
  process.exit(1);
}

const { data: matches, error: mErr } = await sb
  .from("tournament_matches")
  .select(
    "id, phase, round, status, scheduled_at, sort_order, field_id, home_application_id, away_application_id, home_external_team_id, away_external_team_id, home_score, away_score, next_match_id, next_match_slot, loser_next_match_id, loser_next_match_slot, predicted_kickoff_at, actual_started_at, actual_ended_at, paused_at",
  )
  .eq("tournament_id", TOURNAMENT_ID)
  .order("sort_order", { ascending: true });

if (mErr || !matches) {
  console.log(JSON.stringify({ status: "STOP", reason: "matches", error: mErr?.message }));
  process.exit(1);
}

const rows = matches;
const ko = rows.filter((m) => m.phase === "knockout");
const league = rows.filter((m) => m.phase !== "knockout");
const koOct = ko.filter((m) => String(m.scheduled_at || "").startsWith("2026-10-27"));
const koOther = ko.filter((m) => !String(m.scheduled_at || "").startsWith("2026-10-27"));
const leagueDec = league.filter((m) => String(m.scheduled_at || "").startsWith("2026-12-27"));
const leagueOther = league.filter((m) => !String(m.scheduled_at || "").startsWith("2026-12-27"));
const nonScheduled = rows.filter((m) => m.status !== "scheduled");
const activeish = rows.filter(
  (m) =>
    m.status === "live" ||
    m.status === "completed" ||
    m.paused_at ||
    m.actual_started_at ||
    m.actual_ended_at,
);

const checks = {
  matchCount30: rows.length === 30,
  koCount8: ko.length === 8,
  leagueCount22: league.length === 22,
  allKoOnOct27: koOct.length === 8 && koOther.length === 0,
  allLeagueOnDec27: leagueDec.length === 22 && leagueOther.length === 0,
  allScheduled: nonScheduled.length === 0,
  noneActivePausedCompleted: activeish.length === 0,
};

const stop = Object.values(checks).some((v) => !v);

const out = {
  status: stop ? "STOP" : "PASS",
  tournament,
  checks,
  counts: {
    total: rows.length,
    ko: ko.length,
    league: league.length,
    koOct: koOct.length,
    koOther: koOther.length,
    leagueDec: leagueDec.length,
    leagueOther: leagueOther.length,
    nonScheduled: nonScheduled.length,
    activeish: activeish.length,
  },
  koTargets: koOct.map((m) => ({
    id: m.id,
    phase: m.phase,
    round: m.round,
    status: m.status,
    scheduled_at: m.scheduled_at,
    sort_order: m.sort_order,
    field_id: m.field_id,
    next_match_id: m.next_match_id,
    loser_next_match_id: m.loser_next_match_id,
    home: m.home_application_id ?? m.home_external_team_id,
    away: m.away_application_id ?? m.away_external_team_id,
    home_score: m.home_score,
    away_score: m.away_score,
  })),
  anomalies: {
    koOther,
    leagueOther,
    nonScheduled,
    activeish,
  },
  all: rows,
};

mkdirSync("Release-7-1-1-Hotfix/artifacts/u14-schedule", { recursive: true });
writeFileSync(
  "Release-7-1-1-Hotfix/artifacts/u14-schedule/data-correction-preflight.json",
  JSON.stringify(out, null, 2),
);
console.log(
  JSON.stringify(
    {
      status: out.status,
      tournament: out.tournament,
      checks: out.checks,
      counts: out.counts,
      koIds: out.koTargets.map((m) => m.id),
      koTargets: out.koTargets,
    },
    null,
    2,
  ),
);
process.exit(stop ? 1 : 0);
