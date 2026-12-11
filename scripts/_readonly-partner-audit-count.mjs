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
  env.SUPABASE_SERVICE_ROLE_KEY ||
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  console.log(JSON.stringify({ status: "BLOCKED", reason: "missing supabase url or key" }));
  process.exit(0);
}

const sb = createClient(url, key, { auth: { persistSession: false } });
const out = {
  status: "OK",
  urlHost: new URL(url).host,
  keyType: env.SUPABASE_SERVICE_ROLE_KEY ? "service_role" : "anon",
};

for (const table of ["partners", "tournament_partners"]) {
  const { count, error } = await sb.from(table).select("*", { count: "exact", head: true });
  out[table] = error ? { error: error.message } : { count };
}

const { data: logoRows, error: logoError } = await sb
  .from("partners")
  .select("id, logo_url, is_active");

if (!logoError && logoRows) {
  out.logoAudit = {
    total: logoRows.length,
    withLogoUrl: logoRows.filter((row) => row.logo_url?.trim()).length,
    withoutLogoUrl: logoRows.filter((row) => !row.logo_url?.trim()).length,
    activeWithoutLogo: logoRows.filter((row) => row.is_active && !row.logo_url?.trim()).length,
  };
}

const { data: assignments, error: assignmentError } = await sb
  .from("tournament_partners")
  .select("role, show_live, show_public, show_pdf, show_poster");

if (!assignmentError && assignments) {
  const mains = assignments.filter((row) => row.role === "main").length;
  out.tournament_partners_roles = {
    total: assignments.length,
    main: mains,
    partner: assignments.length - mains,
  };
  out.visibilityColumnsPresent = {
    show_live: assignments.every((row) => typeof row.show_live === "boolean"),
    show_public: assignments.every((row) => typeof row.show_public === "boolean"),
    show_pdf: assignments.every((row) => typeof row.show_pdf === "boolean"),
    show_poster: assignments.every((row) => typeof row.show_poster === "boolean"),
  };
}

let storageObjects = null;
if (env.SUPABASE_SERVICE_ROLE_KEY) {
  const { data, error } = await sb.storage.from("partner-logos").list("partners", {
    limit: 1000,
  });
  if (error) {
    storageObjects = { error: error.message };
  } else {
    const files = [];
    for (const entry of data ?? []) {
      if (entry.id) files.push(entry.name);
    }
    storageObjects = { topLevelPartnerFolders: (data ?? []).length, listedEntries: files.length };
  }
} else {
  storageObjects = { skipped: "anon key — storage listing not attempted" };
}

out.partnerLogosBucket = storageObjects;
console.log(JSON.stringify(out, null, 2));