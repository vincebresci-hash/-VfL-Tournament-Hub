/**
 * Read-only inventory for U9/U10 via public Supabase REST (publishable key).
 * Does not print secrets. Writes JSON under Release-7-1-1-Hotfix/artifacts.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1-Hotfix", "artifacts");

function loadEnv(raw) {
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
  return env;
}

async function get(base, key, path) {
  const r = await fetch(`${base}/rest/v1/${path}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
    },
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${path} → ${r.status} ${text.slice(0, 240)}`);
  return JSON.parse(text);
}

const TARGETS = {
  u10: "308f82ec-7443-4979-9736-162ce2bf2007",
  u9v: "5ab1c30f-b7e8-4087-bd64-0b1ba6917960",
  u9n: "d56fa99c-6032-4af2-87e5-e1d24a206b56",
  u8: "64711cf5-f026-43a5-bd8c-d4b9cbe88e8d",
  u13: "23050efa-5b9a-442b-bd73-5210c696beb4",
  u15: "0ef66a53-46e4-4bdc-a142-c50f81103f9d",
};

async function main() {
  const env = loadEnv(await readFile(join(ROOT, ".env.local"), "utf8"));
  const base = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL / PUBLISHABLE_KEY");

  const out = { fetchedAt: new Date().toISOString(), readOnly: true, targets: {} };

  for (const [label, id] of Object.entries(TARGETS)) {
    const [tournament, groups, fields, matches] = await Promise.all([
      get(
        base,
        key,
        `tournaments?id=eq.${id}&select=id,slug,name,competition_format,knockout_cutoff,league_matches_per_team,age_group,play_format,status`,
      ),
      get(base, key, `tournament_groups?tournament_id=eq.${id}&select=*&order=name.asc`),
      get(base, key, `tournament_fields?tournament_id=eq.${id}&select=*&order=sort_order.asc`),
      get(
        base,
        key,
        `tournament_matches?tournament_id=eq.${id}&select=*&order=sort_order.asc`,
      ),
    ]);

    const phaseCounts = {};
    const matchTypeCounts = {};
    const byGroup = {};
    let scored = 0;
    for (const m of matches) {
      phaseCounts[m.phase ?? "null"] = (phaseCounts[m.phase ?? "null"] || 0) + 1;
      matchTypeCounts[m.match_type ?? "null"] =
        (matchTypeCounts[m.match_type ?? "null"] || 0) + 1;
      byGroup[m.group_id ?? "null"] = (byGroup[m.group_id ?? "null"] || 0) + 1;
      if (m.home_score != null || m.away_score != null) scored += 1;
    }

    const koish = matches.filter(
      (m) =>
        m.phase === "knockout" ||
        m.phase === "endrunde" ||
        m.match_type === "knockout" ||
        (typeof m.bracket_slot === "number" && m.bracket_slot > 0) ||
        (m.round != null && String(m.round).toLowerCase().includes("final")),
    );

    out.targets[label] = {
      tournament: tournament[0] ?? null,
      groupCount: groups.length,
      groups: groups.map((g) => ({
        id: g.id,
        name: g.name,
        code: g.code ?? null,
        sort_order: g.sort_order ?? null,
      })),
      fieldCount: fields.length,
      fields: fields.map((f) => ({ id: f.id, name: f.name, sort_order: f.sort_order })),
      matchCount: matches.length,
      scoredMatchCount: scored,
      phaseCounts,
      matchTypeCounts,
      matchesByGroup: byGroup,
      knockoutMatchCount: koish.length,
      sampleKnockout: koish.slice(0, 8).map((m) => ({
        id: m.id,
        phase: m.phase,
        match_type: m.match_type,
        round: m.round,
        bracket_slot: m.bracket_slot,
        scheduled_at: m.scheduled_at,
      })),
      sampleLeague: matches
        .filter((m) => !koish.some((k) => k.id === m.id))
        .slice(0, 5)
        .map((m) => ({
          id: m.id,
          phase: m.phase,
          match_type: m.match_type,
          group_id: m.group_id,
          scheduled_at: m.scheduled_at,
        })),
      applications: "BLOCKED (401 with publishable key)",
      sponsors: "BLOCKED (applications/sponsors RLS; publishable key read-only)",
    };
  }

  await mkdir(OUT, { recursive: true });
  const path = join(OUT, "u9-u10-inventory-readonly.json");
  await writeFile(path, JSON.stringify(out, null, 2));

  for (const [label, v] of Object.entries(out.targets)) {
    const t = v.tournament;
    console.log(
      [
        label,
        t?.slug,
        `format=${t?.competition_format}`,
        `cutoff=${t?.knockout_cutoff}`,
        `lpt=${t?.league_matches_per_team}`,
        `groups=${v.groupCount}`,
        `fields=${v.fieldCount}`,
        `matches=${v.matchCount}`,
        `ko=${v.knockoutMatchCount}`,
        `phases=${JSON.stringify(v.phaseCounts)}`,
        `types=${JSON.stringify(v.matchTypeCounts)}`,
      ].join(" | "),
    );
  }
  console.log(`Wrote ${path}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
