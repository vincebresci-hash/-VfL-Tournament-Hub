import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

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

const { data: tournaments, error: tErr } = await sb
  .from("tournaments")
  .select("id, name, slug, date, start_time, competition_format, status")
  .ilike("name", "%U14%");

if (tErr) {
  console.error(tErr);
  process.exit(1);
}

const u14 =
  (tournaments ?? []).find((row) =>
    /kreissparkasse|next generation/i.test(row.name),
  ) ?? (tournaments ?? [])[0];

if (!u14) {
  console.log(JSON.stringify({ status: "NOT_FOUND", tournaments }, null, 2));
  process.exit(0);
}

const { data: matches, error: mErr } = await sb
  .from("tournament_matches")
  .select(
    "id, phase, round, status, scheduled_at, sort_order, field_id, home_application_id, away_application_id, home_external_team_id, away_external_team_id, predicted_kickoff_at, actual_started_at, actual_ended_at, home_score, away_score",
  )
  .eq("tournament_id", u14.id)
  .order("scheduled_at", { ascending: true })
  .order("sort_order", { ascending: true });

if (mErr) {
  console.error(mErr);
  process.exit(1);
}

const rows = matches ?? [];
const byPhase = {};
const byStatus = {};
for (const match of rows) {
  byPhase[match.phase] = (byPhase[match.phase] ?? 0) + 1;
  byStatus[match.status] = (byStatus[match.status] ?? 0) + 1;
}

const scheduled = rows
  .filter((match) => match.status === "scheduled")
  .slice()
  .sort((a, b) =>
    String(a.scheduled_at ?? "~").localeCompare(String(b.scheduled_at ?? "~")),
  );

const firstLeague = scheduled.find((match) => match.phase !== "knockout");
const firstKo = scheduled.find((match) => match.phase === "knockout");

const summary = {
  status: "OK",
  tournament: u14,
  matchCount: rows.length,
  byPhase,
  byStatus,
  firstByScheduledAt: scheduled[0]
    ? {
        id: scheduled[0].id,
        phase: scheduled[0].phase,
        round: scheduled[0].round,
        scheduled_at: scheduled[0].scheduled_at,
        sort_order: scheduled[0].sort_order,
        predicted_kickoff_at: scheduled[0].predicted_kickoff_at,
      }
    : null,
  firstLeague: firstLeague
    ? {
        id: firstLeague.id,
        scheduled_at: firstLeague.scheduled_at,
        sort_order: firstLeague.sort_order,
      }
    : null,
  firstKo: firstKo
    ? {
        id: firstKo.id,
        round: firstKo.round,
        scheduled_at: firstKo.scheduled_at,
        sort_order: firstKo.sort_order,
      }
    : null,
  chronologicalHead: scheduled.slice(0, 8).map((match) => ({
    id: match.id,
    phase: match.phase,
    round: match.round,
    scheduled_at: match.scheduled_at,
    sort_order: match.sort_order,
    predicted_kickoff_at: match.predicted_kickoff_at,
  })),
  chronologicalTail: scheduled.slice(-6).map((match) => ({
    id: match.id,
    phase: match.phase,
    round: match.round,
    scheduled_at: match.scheduled_at,
    sort_order: match.sort_order,
  })),
  all: rows.map((match) => ({
    id: match.id,
    phase: match.phase,
    round: match.round,
    status: match.status,
    scheduled_at: match.scheduled_at,
    sort_order: match.sort_order,
    predicted_kickoff_at: match.predicted_kickoff_at,
    actual_started_at: match.actual_started_at,
    actual_ended_at: match.actual_ended_at,
    home: match.home_application_id ?? match.home_external_team_id,
    away: match.away_application_id ?? match.away_external_team_id,
  })),
};

mkdirSync("Release-7-1-1-Hotfix/artifacts/u14-schedule", { recursive: true });
writeFileSync(
  "Release-7-1-1-Hotfix/artifacts/u14-schedule/readonly-inventory.json",
  JSON.stringify(summary, null, 2),
);
console.log(
  JSON.stringify(
    {
      tournament: summary.tournament,
      matchCount: summary.matchCount,
      byPhase: summary.byPhase,
      byStatus: summary.byStatus,
      firstByScheduledAt: summary.firstByScheduledAt,
      firstLeague: summary.firstLeague,
      firstKo: summary.firstKo,
      chronologicalHead: summary.chronologicalHead,
    },
    null,
    2,
  ),
);
