/**
 * CL Release 5 E2E seed — DISPOSABLE LOCAL Supabase only.
 *
 * Creates one independent assigned and one independent unassigned ten-team
 * tournament per Playwright viewport. Desktop/mobile can therefore run in
 * parallel without racing on the same schedule. All identities are synthetic.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const email = process.env.E2E_ADMIN_EMAIL ?? "";
const password = process.env.E2E_ADMIN_PASSWORD ?? "";
const slugPrefix = process.env.E2E_SLUG_B ?? "cl5-scenario-b";

function fail(message) {
  throw new Error(`ci-seed: ${message}`);
}

const parsedUrl = new URL(url);
if (
  parsedUrl.protocol !== "http:" ||
  !["127.0.0.1", "localhost"].includes(parsedUrl.hostname) ||
  parsedUrl.port !== "54321"
) {
  fail("refusing non-local Supabase URL");
}
if (/ogopebvpojuvheimzged|supabase\.co/i.test(url)) fail("hosted Supabase reference detected");
if (!serviceKey) fail("SUPABASE_SERVICE_ROLE_KEY is required (local only)");
if (!email || !password) fail("synthetic E2E admin credentials are required");
if (!/^[a-z0-9-]+$/.test(slugPrefix)) fail("invalid synthetic slug prefix");

const db = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let userId = null;
const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
if (created.error) {
  const list = await db.auth.admin.listUsers();
  userId = list.data?.users?.find((user) => user.email === email)?.id ?? null;
  if (!userId) fail(`could not create or find synthetic admin: ${created.error.message}`);
} else {
  userId = created.data.user?.id ?? null;
}
if (!userId) fail("synthetic admin has no user id");
const roleUpdate = await db
  .from("profiles")
  .update({ role: "super-admin", is_active: true })
  .eq("id", userId)
  .select("id, role")
  .maybeSingle();
if (roleUpdate.error || roleUpdate.data?.role !== "super-admin") {
  fail(`could not set synthetic admin role: ${roleUpdate.error?.message ?? "no profile"}`);
}

async function ensureClub(name) {
  const existing = await db.from("clubs").select("id").eq("name", name).maybeSingle();
  if (existing.error) fail(`club lookup failed (${name}): ${existing.error.message}`);
  if (existing.data?.id) return existing.data.id;
  const inserted = await db.from("clubs").insert({ name }).select("id").single();
  if (inserted.error) fail(`club insert failed (${name}): ${inserted.error.message}`);
  return inserted.data.id;
}

const blueClubId = await ensureClub("Blue Test Club");
const yellowClubId = await ensureClub("Yellow Test Club");

async function ensureTournament(slug, name) {
  const existing = await db.from("tournaments").select("id").eq("slug", slug).maybeSingle();
  if (existing.error) fail(`tournament lookup failed (${slug}): ${existing.error.message}`);
  if (existing.data?.id) return existing.data.id;
  const inserted = await db
    .from("tournaments")
    .insert({ slug, name, age_group: "U13", date: "2026-12-27" })
    .select("id")
    .single();
  if (inserted.error) fail(`tournament insert failed (${slug}): ${inserted.error.message}`);
  return inserted.data.id;
}

async function ensureScenario({ slug, assigned }) {
  const tournamentId = await ensureTournament(
    slug,
    `${assigned ? "CL5 20/20" : "CL5 Club-Fail-safe"} (${slug.endsWith("mobile") ? "Mobile" : "Desktop"})`,
  );

  const existingApplications = await db
    .from("applications")
    .select("id")
    .eq("tournament_id", tournamentId)
    .eq("status", "accepted");
  if (existingApplications.error) fail(`application lookup failed (${slug}): ${existingApplications.error.message}`);
  const existingCount = existingApplications.data?.length ?? 0;
  if (existingCount < 10) {
    const rows = Array.from({ length: 10 - existingCount }, (_, offset) => {
      const index = existingCount + offset;
      const blue = index % 2 === 0;
      const teamName = assigned
        ? `${blue ? "Blue" : "Yellow"} Team ${String(index + 1).padStart(2, "0")}`
        : `Unassigned Team ${String(index + 1).padStart(2, "0")}`;
      return {
        tournament_id: tournamentId,
        status: "accepted",
        contact_email: `${slug}-team-${index + 1}@example.test`,
        contact_first_name: teamName,
        team_name: teamName,
        club_name: assigned ? (blue ? "Blue Test Club" : "Yellow Test Club") : null,
        club_id: assigned ? (blue ? blueClubId : yellowClubId) : null,
      };
    });
    const inserted = await db.from("applications").insert(rows).select("id");
    if (inserted.error) fail(`application insert failed (${slug}): ${inserted.error.message}`);
  }

  const existingFields = await db.from("tournament_fields").select("id").eq("tournament_id", tournamentId);
  if (existingFields.error) fail(`field lookup failed (${slug}): ${existingFields.error.message}`);
  const fieldCount = existingFields.data?.length ?? 0;
  if (fieldCount < 3) {
    const rows = Array.from({ length: 3 - fieldCount }, (_, offset) => ({
      tournament_id: tournamentId,
      name: `Platz ${fieldCount + offset + 1}`,
      sort_order: fieldCount + offset,
    }));
    const inserted = await db.from("tournament_fields").insert(rows).select("id");
    if (inserted.error) fail(`field insert failed (${slug}): ${inserted.error.message}`);
  }
}

// CL Release 6.1 §3: the exact 11-team acceptance roster. Only two teams carry a
// stored club_id (VfL Kirchheim 1 and SG Sonnenhof Großaspach); nine are
// recognised by name alone. VfL Kirchheim 1 + VfL Kirchheim 2 are one club.
const kirchheimClubId = await ensureClub("VfL Kirchheim");
const aspachClubId = await ensureClub("SG Sonnenhof Großaspach");
const ELEVEN_ROSTER = [
  { team: "SGM Neckartenzlingen/Grafenberg", clubId: null },
  { team: "SG Sonnenhof Großaspach", clubId: aspachClubId },
  { team: "TSG Ehingen", clubId: null },
  { team: "TV Altenstadt B2", clubId: null },
  { team: "FC Esslingen", clubId: null },
  { team: "VfL Kirchheim 2", clubId: null },
  { team: "TSV Ötlingen", clubId: null },
  { team: "TSV Jesingen", clubId: null },
  { team: "SC Altbach", clubId: null },
  { team: "FV 09 Nürtingen", clubId: null },
  { team: "VfL Kirchheim 1", clubId: kirchheimClubId },
];

async function ensureElevenTeamScenario(slug) {
  const tournamentId = await ensureTournament(
    slug,
    `CL6.1 11-Team-Abnahme (${slug.endsWith("mobile") ? "Mobile" : "Desktop"})`,
  );
  const existingApplications = await db
    .from("applications")
    .select("id")
    .eq("tournament_id", tournamentId)
    .eq("status", "accepted");
  if (existingApplications.error) fail(`application lookup failed (${slug}): ${existingApplications.error.message}`);
  if ((existingApplications.data?.length ?? 0) < ELEVEN_ROSTER.length) {
    const rows = ELEVEN_ROSTER.map((entry, index) => ({
      tournament_id: tournamentId,
      status: "accepted",
      contact_email: `${slug}-team-${index + 1}@example.test`,
      contact_first_name: entry.team,
      team_name: entry.team,
      club_name: entry.clubId ? entry.team : null,
      club_id: entry.clubId,
    }));
    const inserted = await db.from("applications").insert(rows).select("id");
    if (inserted.error) fail(`application insert failed (${slug}): ${inserted.error.message}`);
  }
  const existingFields = await db.from("tournament_fields").select("id").eq("tournament_id", tournamentId);
  if (existingFields.error) fail(`field lookup failed (${slug}): ${existingFields.error.message}`);
  if ((existingFields.data?.length ?? 0) < 1) {
    const inserted = await db
      .from("tournament_fields")
      .insert({ tournament_id: tournamentId, name: "Platz 1", sort_order: 0 })
      .select("id");
    if (inserted.error) fail(`field insert failed (${slug}): ${inserted.error.message}`);
  }
}

// CL Release 6.2 §E: seed a ready round-robin schedule (no groups) directly, so
// the public Gesamttabelle and the mode-dependent navigation can be verified
// without driving the admin apply flow. Idempotent.
async function ensureRoundRobinMatches(slug) {
  const tournament = await db.from("tournaments").select("id").eq("slug", slug).maybeSingle();
  if (tournament.error || !tournament.data) fail(`round-robin tournament missing (${slug})`);
  const tournamentId = tournament.data.id;

  const existing = await db
    .from("tournament_matches")
    .select("id")
    .eq("tournament_id", tournamentId);
  if (existing.error) fail(`match lookup failed (${slug}): ${existing.error.message}`);
  if ((existing.data?.length ?? 0) > 0) return;

  const apps = await db
    .from("applications")
    .select("id")
    .eq("tournament_id", tournamentId)
    .eq("status", "accepted")
    .order("id", { ascending: true });
  if (apps.error || (apps.data?.length ?? 0) < 4) fail(`round-robin needs >=4 teams (${slug})`);
  const field = await db
    .from("tournament_fields")
    .select("id")
    .eq("tournament_id", tournamentId)
    .order("sort_order", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (field.error || !field.data) fail(`round-robin field missing (${slug})`);

  const ids = apps.data.map((row) => row.id);
  const rows = [];
  for (let index = 0; index + 1 < ids.length; index += 2) {
    rows.push({
      tournament_id: tournamentId,
      group_id: null,
      field_id: field.data.id,
      home_application_id: ids[index],
      away_application_id: ids[index + 1],
      scheduled_at: new Date(Date.UTC(2026, 11, 27, 9, index * 5)).toISOString(),
      duration_minutes: 10,
      status: "scheduled",
      phase: "group",
      sort_order: index / 2,
    });
  }
  const inserted = await db.from("tournament_matches").insert(rows).select("id");
  if (inserted.error) fail(`round-robin match insert failed (${slug}): ${inserted.error.message}`);
}

/**
 * Release 7.0.1 identity fixture:
 * Normannia has the correct club_id + logo, but denormalized application
 * club_name/team_name still say "VfL Kirchheim…". The query layer must surface
 * the canonical clubs.name so public/admin/live never show "VfL Kirchheim 3".
 */
async function ensureNormanniaIdentityScenario(slug) {
  const normanniaClubId = await ensureClub("1. FC Normannia Gmünd");
  const kirchheimClubId = await ensureClub("VfL Kirchheim");
  const tournamentId = await ensureTournament(slug, "R701 Normannia Identity Cup");

  const existingApps = await db
    .from("applications")
    .select("id, team_name, club_id")
    .eq("tournament_id", tournamentId)
    .eq("status", "accepted");
  if (existingApps.error) fail(`normannia application lookup failed: ${existingApps.error.message}`);
  if ((existingApps.data?.length ?? 0) === 0) {
    const rows = [
      {
        tournament_id: tournamentId,
        club_name: "VfL Kirchheim",
        team_name: "VfL Kirchheim I",
        age_group: "U12",
        birth_year: 2014,
        status: "accepted",
        contact_email: `${slug}-kirchheim-1@example.test`,
        contact_first_name: "Kirchheim 1",
        club_id: kirchheimClubId,
      },
      {
        tournament_id: tournamentId,
        club_name: "VfL Kirchheim",
        team_name: "VfL Kirchheim II",
        age_group: "U12",
        birth_year: 2014,
        status: "accepted",
        contact_email: `${slug}-kirchheim-2@example.test`,
        contact_first_name: "Kirchheim 2",
        club_id: kirchheimClubId,
      },
      {
        tournament_id: tournamentId,
        // Intentionally wrong denormalized strings; club_id points at Normannia.
        club_name: "VfL Kirchheim",
        team_name: "VfL Kirchheim 3",
        age_group: "U12",
        birth_year: 2014,
        status: "accepted",
        contact_email: `${slug}-normannia@example.test`,
        contact_first_name: "Normannia",
        club_id: normanniaClubId,
      },
      {
        tournament_id: tournamentId,
        club_name: "Blue Test Club",
        team_name: "Blue Team 04",
        age_group: "U12",
        birth_year: 2014,
        status: "accepted",
        contact_email: `${slug}-blue-4@example.test`,
        contact_first_name: "Blue 4",
        club_id: blueClubId,
      },
    ];
    const inserted = await db.from("applications").insert(rows).select("id");
    if (inserted.error) fail(`normannia application insert failed: ${inserted.error.message}`);
  }

  const existingFields = await db
    .from("tournament_fields")
    .select("id")
    .eq("tournament_id", tournamentId);
  if (existingFields.error) fail(`normannia field lookup failed: ${existingFields.error.message}`);
  if ((existingFields.data?.length ?? 0) === 0) {
    const inserted = await db.from("tournament_fields").insert([
      { tournament_id: tournamentId, name: "Feld 1", sort_order: 1 },
      { tournament_id: tournamentId, name: "Feld 2", sort_order: 2 },
    ]);
    if (inserted.error) fail(`normannia field insert failed: ${inserted.error.message}`);
  }

  await ensureRoundRobinMatches(slug);
}

for (const viewport of ["desktop", "mobile"]) {
  await ensureScenario({ slug: `${slugPrefix}-${viewport}`, assigned: true });
  await ensureScenario({ slug: `${slugPrefix}-missing-${viewport}`, assigned: false });
  await ensureElevenTeamScenario(`${slugPrefix}-eleven-${viewport}`);
  // CL Release 6.2 acceptance scenarios: a dedicated Champions League tournament
  // (cockpit + public bracket) and a round-robin tournament (Gesamttabelle + nav),
  // each isolated per viewport so they never collide with the 6.1 flow.
  await ensureScenario({ slug: `${slugPrefix}-62cl-${viewport}`, assigned: true });
  await ensureScenario({ slug: `${slugPrefix}-62rr-${viewport}`, assigned: true });
  await ensureRoundRobinMatches(`${slugPrefix}-62rr-${viewport}`);
  // Dedicated 11-team CL tournament for the full 30-game browser acceptance.
  await ensureElevenTeamScenario(`${slugPrefix}-62full-${viewport}`);
}

await ensureNormanniaIdentityScenario(`${slugPrefix}-normannia-desktop`);

console.log("ci-seed ok: synthetic admin, synthetic clubs, isolated ten-/eleven-team tournaments incl. 6.2 CL + round-robin + Normannia identity fixture");
