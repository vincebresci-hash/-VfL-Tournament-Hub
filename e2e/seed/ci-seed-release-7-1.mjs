/**
 * Release 7.1 (Smart Tournament Control) E2E seed — DISPOSABLE LOCAL Supabase only.
 *
 * Run AFTER e2e/seed/ci-seed.mjs (it is idempotent and also works standalone).
 *
 * Creates, per Playwright scenario, one dedicated and independent tournament so
 * desktop / tablet / mobile runs never race on the same matches:
 *
 *   <prefix>-desktop | <prefix>-tablet | <prefix>-mobile
 *     - 3 fields (Platz 1..3)
 *     - 6 accepted, club-assigned teams
 *     - 9 scheduled group matches, 3 per field (helper boards have work)
 *     - live page already published (live_published_at) so the public
 *       interim-vs-official check needs no extra admin click
 *
 *   <prefix>-conflict
 *     - 3 fields, 4 teams, 2 scheduled matches on the SAME field with
 *       overlapping time windows -> deterministic "Feldüberschneidung" for the
 *       Smart Assistant (critical + "Manuell prüfen" proposal).
 *
 * All identities are synthetic (@example.test). The tournament date lies a few
 * days in the FUTURE relative to seeding so no match is "late" when the suite
 * runs (the assistant/time panels stay free of time-dependent warnings).
 *
 * Refuses anything but the fixed local Supabase stack (127.0.0.1/localhost:54321).
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const email = process.env.E2E_ADMIN_EMAIL ?? "";
const password = process.env.E2E_ADMIN_PASSWORD ?? "";
const slugPrefix = process.env.E2E_SLUG_71 ?? "release71-control";

function fail(message) {
  throw new Error(`ci-seed-release-7-1: ${message}`);
}

if (!url) fail("NEXT_PUBLIC_SUPABASE_URL is required (local only)");
let parsedUrl;
try {
  parsedUrl = new URL(url);
} catch {
  fail("invalid Supabase URL");
}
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

// ---- synthetic admin (idempotent, same contract as ci-seed.mjs) -------------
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

// ---- helpers ----------------------------------------------------------------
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

/** Date (YYYY-MM-DD, UTC) a few days after seeding: nothing is "late" at test time. */
function futureDate(daysAhead = 3) {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

/** UTC timestamp for `HH:MM` on the tournament date (display zone is irrelevant here). */
function slotIso(date, hour, minute) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hour, minute)).toISOString();
}

async function ensureTournament(slug, name) {
  const publishedAt = new Date().toISOString();
  const existing = await db
    .from("tournaments")
    .select("id, date, live_published_at")
    .eq("slug", slug)
    .maybeSingle();
  if (existing.error) fail(`tournament lookup failed (${slug}): ${existing.error.message}`);
  if (existing.data?.id) {
    if (!existing.data.live_published_at) {
      const update = await db
        .from("tournaments")
        .update({ live_published_at: publishedAt })
        .eq("id", existing.data.id);
      if (update.error) fail(`tournament publish failed (${slug}): ${update.error.message}`);
    }
    return { id: existing.data.id, date: String(existing.data.date).slice(0, 10) };
  }
  const date = futureDate();
  const inserted = await db
    .from("tournaments")
    .insert({ slug, name, age_group: "U13", date, live_published_at: publishedAt })
    .select("id, date")
    .single();
  if (inserted.error) fail(`tournament insert failed (${slug}): ${inserted.error.message}`);
  return { id: inserted.data.id, date: String(inserted.data.date).slice(0, 10) };
}

async function ensureFields(tournamentId, slug) {
  const existing = await db
    .from("tournament_fields")
    .select("id, name, sort_order")
    .eq("tournament_id", tournamentId)
    .order("sort_order", { ascending: true });
  if (existing.error) fail(`field lookup failed (${slug}): ${existing.error.message}`);
  const have = existing.data ?? [];
  if (have.length < 3) {
    const rows = Array.from({ length: 3 - have.length }, (_, offset) => ({
      tournament_id: tournamentId,
      name: `Platz ${have.length + offset + 1}`,
      sort_order: have.length + offset,
    }));
    const inserted = await db.from("tournament_fields").insert(rows);
    if (inserted.error) fail(`field insert failed (${slug}): ${inserted.error.message}`);
  }
  const final = await db
    .from("tournament_fields")
    .select("id, name, sort_order")
    .eq("tournament_id", tournamentId)
    .order("sort_order", { ascending: true });
  if (final.error || (final.data?.length ?? 0) < 3) fail(`fields missing after seed (${slug})`);
  return final.data;
}

async function ensureTeams(tournamentId, slug, count) {
  const existing = await db
    .from("applications")
    .select("id")
    .eq("tournament_id", tournamentId)
    .eq("status", "accepted");
  if (existing.error) fail(`application lookup failed (${slug}): ${existing.error.message}`);
  const have = existing.data?.length ?? 0;
  if (have < count) {
    const rows = Array.from({ length: count - have }, (_, offset) => {
      const index = have + offset;
      const blue = index % 2 === 0;
      const teamName = `${blue ? "Blue" : "Yellow"} Team ${String(index + 1).padStart(2, "0")}`;
      return {
        tournament_id: tournamentId,
        status: "accepted",
        contact_email: `${slug}-team-${index + 1}@example.test`,
        contact_first_name: teamName,
        team_name: teamName,
        club_name: blue ? "Blue Test Club" : "Yellow Test Club",
        club_id: blue ? blueClubId : yellowClubId,
      };
    });
    const inserted = await db.from("applications").insert(rows);
    if (inserted.error) fail(`application insert failed (${slug}): ${inserted.error.message}`);
  }
  const final = await db
    .from("applications")
    .select("id")
    .eq("tournament_id", tournamentId)
    .eq("status", "accepted")
    .order("id", { ascending: true });
  if (final.error || (final.data?.length ?? 0) < count) fail(`teams missing after seed (${slug})`);
  return final.data.map((row) => row.id);
}

async function insertMatchesIfEmpty(tournamentId, slug, rows) {
  const existing = await db.from("tournament_matches").select("id").eq("tournament_id", tournamentId);
  if (existing.error) fail(`match lookup failed (${slug}): ${existing.error.message}`);
  if ((existing.data?.length ?? 0) > 0) return;
  const inserted = await db.from("tournament_matches").insert(rows);
  if (inserted.error) fail(`match insert failed (${slug}): ${inserted.error.message}`);
}

/**
 * 6 teams (A..F), 3 fields, 3 time slots (09:00 / 09:15 / 09:30, 10 min each).
 * Every team plays exactly once per slot-row at most -> no team double-booking.
 */
const CONTROL_PLAN = [
  // [fieldIndex, slotIndex, homeIndex, awayIndex]
  [0, 0, 0, 1], // A-B
  [0, 1, 2, 3], // C-D
  [0, 2, 4, 5], // E-F
  [1, 0, 2, 4], // C-E
  [1, 1, 0, 5], // A-F
  [1, 2, 1, 3], // B-D
  [2, 0, 3, 5], // D-F
  [2, 1, 1, 4], // B-E
  [2, 2, 0, 2], // A-C
];

async function ensureControlScenario(key) {
  const slug = `${slugPrefix}-${key}`;
  const tournament = await ensureTournament(slug, `R7.1 Steuerung (${key})`);
  const fields = await ensureFields(tournament.id, slug);
  const teams = await ensureTeams(tournament.id, slug, 6);
  const rows = CONTROL_PLAN.map(([fieldIndex, slotIndex, home, away], index) => ({
    tournament_id: tournament.id,
    group_id: null,
    field_id: fields[fieldIndex].id,
    home_application_id: teams[home],
    away_application_id: teams[away],
    scheduled_at: slotIso(tournament.date, 9, slotIndex * 15),
    duration_minutes: 10,
    status: "scheduled",
    phase: "group",
    sort_order: index,
  }));
  await insertMatchesIfEmpty(tournament.id, slug, rows);
}

async function ensureConflictScenario() {
  const slug = `${slugPrefix}-conflict`;
  const tournament = await ensureTournament(slug, "R7.1 Steuerung (Konflikt)");
  const fields = await ensureFields(tournament.id, slug);
  const teams = await ensureTeams(tournament.id, slug, 4);
  const rows = [
    // Same field (Platz 1), windows 09:00-09:10 and 09:05-09:15 overlap.
    {
      tournament_id: tournament.id,
      group_id: null,
      field_id: fields[0].id,
      home_application_id: teams[0],
      away_application_id: teams[1],
      scheduled_at: slotIso(tournament.date, 9, 0),
      duration_minutes: 10,
      status: "scheduled",
      phase: "group",
      sort_order: 0,
    },
    {
      tournament_id: tournament.id,
      group_id: null,
      field_id: fields[0].id,
      home_application_id: teams[2],
      away_application_id: teams[3],
      scheduled_at: slotIso(tournament.date, 9, 5),
      duration_minutes: 10,
      status: "scheduled",
      phase: "group",
      sort_order: 1,
    },
  ];
  await insertMatchesIfEmpty(tournament.id, slug, rows);
}

/**
 * Dedicated Ergebnisse board fixture for result correction + single/full reset.
 * 4 teams, 1 field, 3 group matches (all scheduled; UI enters/corrects/resets).
 */
async function ensureResetScenario() {
  const slug = `${slugPrefix}-reset`;
  const tournament = await ensureTournament(slug, "R7.1 Ergebnisse Reset");
  const fields = await ensureFields(tournament.id, slug);
  const teams = await ensureTeams(tournament.id, slug, 4);
  const rows = [
    {
      tournament_id: tournament.id,
      group_id: null,
      field_id: fields[0].id,
      home_application_id: teams[0],
      away_application_id: teams[1],
      scheduled_at: slotIso(tournament.date, 10, 0),
      duration_minutes: 12,
      status: "scheduled",
      phase: "group",
      sort_order: 0,
      row_version: 1,
    },
    {
      tournament_id: tournament.id,
      group_id: null,
      field_id: fields[0].id,
      home_application_id: teams[2],
      away_application_id: teams[3],
      scheduled_at: slotIso(tournament.date, 10, 20),
      duration_minutes: 12,
      status: "scheduled",
      phase: "group",
      sort_order: 1,
      row_version: 1,
    },
    {
      tournament_id: tournament.id,
      group_id: null,
      field_id: fields[0].id,
      home_application_id: teams[0],
      away_application_id: teams[2],
      scheduled_at: slotIso(tournament.date, 10, 40),
      duration_minutes: 12,
      status: "scheduled",
      phase: "group",
      sort_order: 2,
      row_version: 1,
    },
  ];
  await insertMatchesIfEmpty(tournament.id, slug, rows);
}

/**
 * Hotfix Bambini: resultless tournament with roster + fields, no matches yet.
 * Admin selects Bambini, previews, and persists competition_format='bambini'.
 */
async function ensureBambiniReadyScenario() {
  const slug = `${slugPrefix}-bambini`;
  const tournament = await ensureTournament(slug, "R7.1.1 Bambini Workflow");
  await ensureFields(tournament.id, slug);
  const teams = await ensureTeams(tournament.id, slug, 6);
  // One festival group so classic generation can emit UUID group keys.
  const groups = await db
    .from("tournament_groups")
    .select("id")
    .eq("tournament_id", tournament.id);
  if (groups.error) fail(`bambini group lookup failed (${slug}): ${groups.error.message}`);
  let groupId = groups.data?.[0]?.id ?? null;
  if (!groupId) {
    const created = await db
      .from("tournament_groups")
      .insert({ tournament_id: tournament.id, name: "Festival", sort_order: 0 })
      .select("id")
      .single();
    if (created.error) fail(`bambini group insert failed (${slug}): ${created.error.message}`);
    groupId = created.data.id;
  }
  const members = await db
    .from("tournament_group_members")
    .select("id")
    .eq("group_id", groupId);
  if (members.error) fail(`bambini member lookup failed (${slug}): ${members.error.message}`);
  if ((members.data?.length ?? 0) < teams.length) {
    const rows = teams.map((applicationId) => ({
      group_id: groupId,
      application_id: applicationId,
    }));
    // Ignore unique conflicts on re-seed.
    const inserted = await db.from("tournament_group_members").insert(rows);
    if (inserted.error && !String(inserted.error.message).toLowerCase().includes("duplicate")) {
      fail(`bambini member insert failed (${slug}): ${inserted.error.message}`);
    }
  }
  // Keep empty schedule so draft Bambini can preview/apply.
  const existing = await db.from("tournament_matches").select("id").eq("tournament_id", tournament.id);
  if (existing.error) fail(`bambini match lookup failed (${slug}): ${existing.error.message}`);
  if ((existing.data?.length ?? 0) > 0) {
    // Idempotent: do not wipe a schedule that already exists from a prior apply.
    return slug;
  }
  // Ensure stored format is not already Bambini/CL so the draft path is exercised.
  const format = await db
    .from("tournaments")
    .update({
      competition_format: "groups-knockout",
      league_matches_per_team: null,
      knockout_cutoff: null,
      match_duration_minutes: 8,
      break_minutes: 2,
      minimum_rest_minutes: 5,
      start_time: "09:00",
    })
    .eq("id", tournament.id);
  if (format.error) fail(`bambini format seed failed (${slug}): ${format.error.message}`);
  return slug;
}

// Dedicated load-test tournament. Never reuse the functional acceptance fixtures.
async function ensureSpectatorLoadScenario() {
  const slug = `${slugPrefix}-spectator-load`;
  const tournament = await ensureTournament(slug, "R7.1 Zuschauerlast (isoliert)");
  const config = await db.from("tournaments").update({ max_teams: 18 }).eq("id", tournament.id);
  if (config.error) fail(`spectator load config failed: ${config.error.message}`);
  const fields = await ensureFields(tournament.id, slug);
  const teams = await ensureTeams(tournament.id, slug, 18);
  const rows = [];
  let slot = 0;
  // Three simultaneous disjoint games per slot; 5 rounds/field, 45 games.
  for (let round = 0; round < 5; round++) {
    for (let game = 0; game < 3; game++, slot++) {
      for (let f = 0; f < 3; f++) {
        const rotation = [0, ...Array.from({ length: 5 }, (_, i) => 1 + (i + round) % 5)];
        rows.push({
          tournament_id: tournament.id, group_id: null, field_id: fields[f].id,
          home_application_id: teams[f * 6 + rotation[game]],
          away_application_id: teams[f * 6 + rotation[5 - game]],
          scheduled_at: slotIso(tournament.date, 9, slot * 15),
          duration_minutes: 10, status: "scheduled", phase: "group", sort_order: rows.length,
        });
      }
    }
  }
  await insertMatchesIfEmpty(tournament.id, slug, rows);
}

for (const key of ["desktop", "tablet", "mobile"]) {
  await ensureControlScenario(key);
}
await ensureConflictScenario();
await ensureResetScenario();
await ensureBambiniReadyScenario();
await ensureSpectatorLoadScenario();

// Dedicated disposable 18-team CL tournament. The browser builds the actual
// 45-match schedule and its pre-planned KO; no fixture may reuse the load test.
const koSlug = `${slugPrefix}-soccer-teck-ko`;
const koTournament = await ensureTournament(koSlug, "R7.2 Soccer-Teck KO (isoliert)");
const koConfig = await db.from("tournaments").update({max_teams:18}).eq("id",koTournament.id);
if (koConfig.error) fail(`KO fixture config failed: ${koConfig.error.message}`);
await ensureFields(koTournament.id, koSlug);
await ensureTeams(koTournament.id, koSlug, 18);

console.log(
  `ci-seed-release-7-1 ok: ${slugPrefix}-{desktop,tablet,mobile} (3 fields, 6 teams, 9 matches, live published) + ${slugPrefix}-conflict + ${slugPrefix}-reset + ${slugPrefix}-bambini`,
);
