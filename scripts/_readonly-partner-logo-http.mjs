import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const index = line.indexOf("=");
      const key = line.slice(0, index);
      let value = line.slice(index + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      return [key, value];
    }),
);

const url = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
const key =
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  console.log(JSON.stringify({ status: "BLOCKED", reason: "missing anon credentials" }));
  process.exit(0);
}

const sb = createClient(url, key, { auth: { persistSession: false } });
const { data: partners, error } = await sb
  .from("partners")
  .select("id, name, logo_url, website_url, is_active, sort_order")
  .order("sort_order", { ascending: true });

if (error) {
  console.log(JSON.stringify({ status: "ERROR", error: error.message }));
  process.exit(1);
}

const logoResults = [];
for (const partner of partners ?? []) {
  let http = null;
  let contentType = null;
  if (partner.logo_url?.trim()) {
    try {
      let response = await fetch(partner.logo_url, { method: "HEAD" });
      if (!response.ok) {
        response = await fetch(partner.logo_url, { method: "GET" });
      }
      http = response.status;
      contentType = response.headers.get("content-type");
    } catch (err) {
      http = `ERR:${err instanceof Error ? err.message : String(err)}`;
    }
  }
  logoResults.push({
    name: partner.name,
    active: partner.is_active,
    sortOrder: partner.sort_order,
    hasWebsite: Boolean(partner.website_url?.trim()),
    logoHttp: http,
    contentType,
    managedBucket: String(partner.logo_url || "").includes("partner-logos"),
  });
}

const { data: assignments } = await sb
  .from("tournament_partners")
  .select("tournament_id, role");

const byTournament = new Map();
for (const row of assignments ?? []) {
  const entry = byTournament.get(row.tournament_id) ?? { main: 0, partner: 0 };
  if (row.role === "main") entry.main += 1;
  else entry.partner += 1;
  byTournament.set(row.tournament_id, entry);
}

console.log(
  JSON.stringify(
    {
      status: "OK",
      partnerCount: partners?.length ?? 0,
      logosChecked: logoResults.length,
      logosHttpOk: logoResults.filter((row) => row.logoHttp === 200).length,
      logosBroken: logoResults.filter((row) => row.logoHttp !== 200),
      tournamentAssignmentRows: assignments?.length ?? 0,
      tournamentsWithAssignments: byTournament.size,
      partners: logoResults,
    },
    null,
    2,
  ),
);
