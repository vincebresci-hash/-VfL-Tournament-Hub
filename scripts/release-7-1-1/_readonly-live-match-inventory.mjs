/**
 * READ-ONLY inventory of productive live matches (possible test starts).
 * Uses anon/public RLS. No resets, no updates, no deletes.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1-Hotfix/artifacts/productive-live-match-inventory.json");

function loadEnv() {
  const env = { ...process.env };
  for (const file of [".env.local", ".env"]) {
    try {
      for (const line of readFileSync(join(ROOT, file), "utf8").split(/\r?\n/)) {
        if (!line || line.startsWith("#")) continue;
        const index = line.indexOf("=");
        if (index < 0) continue;
        const key = line.slice(0, index);
        let value = line.slice(index + 1).trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        if (!env[key]) env[key] = value;
      }
    } catch {
      /* optional */
    }
  }
  return env;
}

async function main() {
  const env = loadEnv();
  const url = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
  const key =
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase URL/anon key");

  const sb = createClient(url, key, { auth: { persistSession: false } });

  const { data: live, error: liveError } = await sb
    .from("tournament_matches")
    .select(
      "id,tournament_id,status,phase,round,actual_started_at,paused_at,field_id,scheduled_at,live_home_score,live_away_score,home_score,away_score",
    )
    .eq("status", "live")
    .limit(200);
  if (liveError) throw new Error(liveError.message);

  const tournamentIds = [...new Set((live ?? []).map((row) => row.tournament_id))];
  let tournaments = [];
  if (tournamentIds.length > 0) {
    const { data, error } = await sb
      .from("tournaments")
      .select("id,name,age_group,competition_format,date,live_published_at")
      .in("id", tournamentIds);
    if (error) throw new Error(error.message);
    tournaments = data ?? [];
  }
  const byId = new Map(tournaments.map((row) => [row.id, row]));

  // Also note completed matches with an actual start today (Berlin) — possible leftovers.
  const { data: startedToday, error: startedError } = await sb
    .from("tournament_matches")
    .select(
      "id,tournament_id,status,phase,actual_started_at,paused_at,field_id,home_score,away_score",
    )
    .not("actual_started_at", "is", null)
    .gte("actual_started_at", new Date(Date.now() - 36 * 3600_000).toISOString())
    .limit(200);
  if (startedError) throw new Error(startedError.message);

  const report = {
    generatedAt: new Date().toISOString(),
    projectHint: url.includes("ogopebvpojuvheimzged") ? "ogopebvpojuvheimzged" : "supabase",
    mode: "READ_ONLY",
    noResets: true,
    liveCount: (live ?? []).length,
    startedLast36hCount: (startedToday ?? []).length,
    live: (live ?? []).map((row) => ({
      ...row,
      tournament: byId.get(row.tournament_id) ?? null,
    })),
    startedLast36h: startedToday ?? [],
    note: "Inventory only via public RLS. Do not auto-reset. Owner decides any cleanup.",
  };

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify(
      {
        ok: true,
        liveCount: report.liveCount,
        startedLast36hCount: report.startedLast36hCount,
        out: OUT.replace(/\\/g, "/"),
      },
      null,
      2,
    ),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
