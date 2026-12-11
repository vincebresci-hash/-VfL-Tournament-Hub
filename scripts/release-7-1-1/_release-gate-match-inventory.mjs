import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1-Hotfix/artifacts/release-gate-match-inventory.json");
const U13_IDS = [
  "3fe310cd-75d6-4c5f-b613-72e9b2017dce",
  "c304031e-e76c-4341-9cc1-de7433d5aa40",
  "25b2964d-d3ff-4c29-819a-dfdf7b3e4477",
];
const U13_TID = "23050efa-5b9a-442b-bd73-5210c696beb4";
const U8_KO = [
  "1bd1122f-0d65-4755-8c64-51b574fcc4b3",
  "11bdd5ed-3fd4-48e2-9852-c0c70fc6c023",
  "07f32082-83c7-4d7f-8ed7-8ec08e195d4c",
  "0d32c411-859d-4f7a-b2c4-b72f167a4a42",
];
const U14_KO = [
  "0e4f672d-d2ed-49b6-ab30-0a540b46f582",
  "4f8b2cb3-a451-4b00-bcc2-2608cc1d2fe7",
  "62b551aa-875e-4714-ba68-efe042e93180",
  "8470d975-64af-4356-bf4d-0ef10289c92b",
  "1fb34916-3d9b-4849-8fc0-45405f21df20",
  "bf1bb6fb-3c4f-4c27-aaab-82853f13c3d5",
  "69386226-4193-44ea-82aa-ae53d9a85f05",
  "59de03f4-d1f2-4226-8f76-1342eb842a2b",
];

function loadEnv() {
  const env = { ...process.env };
  for (const file of [".env.local", ".env"]) {
    try {
      for (const line of readFileSync(join(ROOT, file), "utf8").split(/\r?\n/)) {
        if (!line || line.startsWith("#")) continue;
        const i = line.indexOf("=");
        if (i < 0) continue;
        const key = line.slice(0, i);
        let value = line.slice(i + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
          value = value.slice(1, -1);
        if (!env[key]) env[key] = value;
      }
    } catch {}
  }
  return env;
}

function berlinParts(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(d).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, clock: `${parts.hour}:${parts.minute}` };
}

const env = loadEnv();
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });

const { data: live, error: e1 } = await sb.from("tournament_matches").select("id,tournament_id,status,phase,round,actual_started_at,paused_at,field_id,scheduled_at,live_home_score,live_away_score,home_score,away_score,home_application_id,away_application_id,home_external_team_id,away_external_team_id").eq("status", "live").limit(200);
if (e1) throw e1;
const { data: pausedish, error: e2 } = await sb.from("tournament_matches").select("id,tournament_id,status,paused_at,actual_started_at,field_id").not("paused_at", "is", null).neq("status", "scheduled").limit(200);
if (e2) throw e2;
const { data: u13, error: e3 } = await sb.from("tournament_matches").select("id,tournament_id,status,phase,round,actual_started_at,paused_at,field_id,scheduled_at,live_home_score,live_away_score,home_score,away_score,pause_total_seconds").in("id", U13_IDS);
if (e3) throw e3;
const { data: fields, error: e4 } = await sb.from("tournament_fields").select("id,name,tournament_id").eq("tournament_id", U13_TID);
if (e4) throw e4;
const fieldMap = Object.fromEntries((fields ?? []).map((f) => [f.id, f.name]));
const { data: u8, error: e5 } = await sb.from("tournament_matches").select("id,round,scheduled_at,status,sort_order").in("id", U8_KO);
if (e5) throw e5;
const { data: u14, error: e6 } = await sb.from("tournament_matches").select("id,round,scheduled_at,status,sort_order").in("id", U14_KO);
if (e6) throw e6;
const { data: recentStarts, error: e7 } = await sb.from("tournament_matches").select("id,tournament_id,status,actual_started_at,paused_at,field_id,home_score,away_score").not("actual_started_at", "is", null).gte("actual_started_at", new Date(Date.now() - 72 * 3600_000).toISOString()).limit(300);
if (e7) throw e7;

const u13ExpectedReset = (u13 ?? []).map((m) => {
  const reset =
    m.status === "scheduled" &&
    m.actual_started_at == null &&
    m.paused_at == null &&
    (m.live_home_score == null || m.live_home_score === 0) &&
    (m.live_away_score == null || m.live_away_score === 0);
  return {
    id: m.id,
    status: m.status,
    field_id: m.field_id,
    field_name: fieldMap[m.field_id] ?? null,
    actual_started_at: m.actual_started_at,
    paused_at: m.paused_at,
    live_home_score: m.live_home_score,
    live_away_score: m.live_away_score,
    home_score: m.home_score,
    away_score: m.away_score,
    pause_total_seconds: m.pause_total_seconds,
    reset_ok: reset,
  };
});

const u8Target = {
  "1bd1122f-0d65-4755-8c64-51b574fcc4b3": "17:25",
  "11bdd5ed-3fd4-48e2-9852-c0c70fc6c023": "17:35",
  "07f32082-83c7-4d7f-8ed7-8ec08e195d4c": "17:45",
  "0d32c411-859d-4f7a-b2c4-b72f167a4a42": "17:55",
};
const u8Rows = (u8 ?? []).map((m) => {
  const b = berlinParts(m.scheduled_at);
  return { id: m.id, round: m.round, status: m.status, berlin_clock: b?.clock, target: u8Target[m.id], ok: b?.clock === u8Target[m.id] && m.status === "scheduled" };
});
const u14Rows = (u14 ?? []).map((m) => {
  const b = berlinParts(m.scheduled_at);
  return { id: m.id, round: m.round, status: m.status, berlin_date: b?.date, berlin_clock: b?.clock, ok: b?.date === "2026-12-27" && m.status === "scheduled" };
});

const report = {
  generatedAt: new Date().toISOString(),
  mode: "READ_ONLY",
  noResets: true,
  projectHint: "ogopebvpojuvheimzged",
  systemwide: {
    liveCount: (live ?? []).length,
    liveIds: (live ?? []).map((m) => m.id),
    nonScheduledWithPauseCount: (pausedish ?? []).length,
    startedLast72hCount: (recentStarts ?? []).length,
    startedLast72hNonScheduled: (recentStarts ?? []).filter((m) => m.status !== "scheduled").map((m) => ({ id: m.id, status: m.status, tournament_id: m.tournament_id, actual_started_at: m.actual_started_at })),
  },
  u13TestMatches: {
    expectedIds: U13_IDS,
    found: u13ExpectedReset.length,
    allReset: u13ExpectedReset.length === 3 && u13ExpectedReset.every((r) => r.reset_ok),
    rows: u13ExpectedReset,
  },
  u8KoTime: { expected: 4, okCount: u8Rows.filter((r) => r.ok).length, rows: u8Rows },
  u14KoDate: { expected: 8, okCount: u14Rows.filter((r) => r.ok).length, rows: u14Rows },
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  liveCount: report.systemwide.liveCount,
  u13AllReset: report.u13TestMatches.allReset,
  u8: `${report.u8KoTime.okCount}/4`,
  u14: `${report.u14KoDate.okCount}/8`,
  unexpectedStarts: report.systemwide.startedLast72hNonScheduled.length,
  out: OUT.replace(/\\/g, "/"),
}, null, 2));
