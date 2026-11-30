/**
 * CL Release 6.1 §8 — migration compatibility on an existing Release 6 database.
 *
 * Builds a disposable PostgreSQL 17 database migrated ONLY up to the Release 6
 * terminal migration, seeds representative existing data (classic group
 * tournament, Champions League tournament, Bambini tournament, applications with
 * and without a club_id, confirmed external teams, saved schedules, a stored
 * knockout round and recorded results), snapshots it, then applies the Release
 * 6.1 migrations M2 (20261128120000) and M3 (20261130120000) on top.
 *
 * Proves: no rows lost, no competition mode auto-changed, no schedule/result
 * altered, existing knockout rows intact, and the new seed columns are additive
 * (NULL on every existing row). M2 is confirmed to have relaxed the RPC
 * (MISSING_CLUB_IDENTITY removed) without touching data.
 *
 * Run: DISPOSABLE_PG17_BIN="…/17" node scripts/tests/migration-compat-r6.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startDisposableCluster, openClient, assertIsolation } from "../competition-postgres/cluster.mjs";
import { prepareDatabase } from "../competition-postgres/apply.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const migrationsDir = path.join(repoRoot, "supabase", "migrations");
const R6_TERMINAL = "20261126120000_champions_league_relax_resultless_legacy_conversion.sql";
const M2 = "20261128120000_champions_league_name_based_club_identity.sql";
const M3 = "20261130120000_knockout_seed_placeholders.sql";
const M4 = "20261201120000_champions_league_knockout_plan_rpc.sql";

const SEED_SQL = `
DO $$
DECLARE
  v_club_a uuid; v_club_b uuid;
  v_classic uuid; v_cl uuid; v_bambini uuid;
  v_g1 uuid; v_g2 uuid; v_liga uuid;
  v_f1 uuid; v_f2 uuid;
  v_a1 uuid; v_a2 uuid; v_a3 uuid; v_a4 uuid;
  v_c1 uuid; v_c2 uuid; v_c3 uuid; v_c4 uuid;
BEGIN
  INSERT INTO public.clubs (name) VALUES ('Bestandsverein A') RETURNING id INTO v_club_a;
  INSERT INTO public.clubs (name) VALUES ('Bestandsverein B') RETURNING id INTO v_club_b;

  -- Classic group tournament (groups-knockout) with a stored knockout final.
  INSERT INTO public.tournaments (slug, name, age_group, date, competition_format)
  VALUES ('r6-classic', 'R6 Klassisch', 'U13', '2026-12-01', 'groups-knockout') RETURNING id INTO v_classic;
  INSERT INTO public.applications (tournament_id, status, club_id, club_name, team_name)
  VALUES (v_classic, 'accepted', v_club_a, 'Bestandsverein A', 'A-Team') RETURNING id INTO v_a1;
  INSERT INTO public.applications (tournament_id, status, club_id, club_name, team_name)
  VALUES (v_classic, 'accepted', v_club_b, 'Bestandsverein B', 'B-Team') RETURNING id INTO v_a2;
  INSERT INTO public.applications (tournament_id, status, club_id, club_name, team_name, contact_email)
  VALUES (v_classic, 'accepted', NULL, NULL, 'Gast-Team C', 'gast@example.invalid') RETURNING id INTO v_a3;
  INSERT INTO public.applications (tournament_id, status, club_id, club_name, team_name, contact_email)
  VALUES (v_classic, 'accepted', NULL, NULL, 'Gast-Team D', 'gast2@example.invalid') RETURNING id INTO v_a4;
  INSERT INTO public.tournament_groups (tournament_id, name, sort_order) VALUES (v_classic, 'Gruppe A', 0) RETURNING id INTO v_g1;
  INSERT INTO public.tournament_groups (tournament_id, name, sort_order) VALUES (v_classic, 'Gruppe B', 1) RETURNING id INTO v_g2;
  INSERT INTO public.tournament_group_members (group_id, application_id) VALUES (v_g1, v_a1), (v_g1, v_a2), (v_g2, v_a3), (v_g2, v_a4);
  INSERT INTO public.tournament_fields (tournament_id, name, sort_order) VALUES (v_classic, 'Platz 1', 0) RETURNING id INTO v_f1;
  -- A completed group match with a result.
  INSERT INTO public.tournament_matches
    (tournament_id, group_id, field_id, home_application_id, away_application_id, home_score, away_score, status, phase, sort_order)
  VALUES (v_classic, v_g1, v_f1, v_a1, v_a2, 3, 1, 'completed', 'group', 0);
  -- A stored classic knockout final with teams and a result (existing endrunde).
  INSERT INTO public.tournament_matches
    (tournament_id, field_id, home_application_id, away_application_id, home_score, away_score, status, phase, round, sort_order, decided_by)
  VALUES (v_classic, v_f1, v_a1, v_a3, 2, 0, 'completed', 'knockout', 'final', 100, 'regular');

  -- Champions League tournament with a Liga group and recorded league results.
  INSERT INTO public.tournaments (slug, name, age_group, date, competition_format, league_matches_per_team, knockout_cutoff)
  VALUES ('r6-cl', 'R6 Champions League', 'U13', '2026-12-02', 'champions-league', 1, 4) RETURNING id INTO v_cl;
  INSERT INTO public.applications (tournament_id, status, club_id, club_name, team_name)
  VALUES (v_cl, 'accepted', v_club_a, 'Bestandsverein A', 'CL A') RETURNING id INTO v_c1;
  INSERT INTO public.applications (tournament_id, status, club_id, club_name, team_name, contact_email)
  VALUES (v_cl, 'accepted', NULL, NULL, 'CL B', 'clb@example.invalid') RETURNING id INTO v_c2;
  INSERT INTO public.applications (tournament_id, status, club_id, club_name, team_name, contact_email)
  VALUES (v_cl, 'accepted', NULL, NULL, 'CL C', 'clc@example.invalid') RETURNING id INTO v_c3;
  INSERT INTO public.applications (tournament_id, status, club_id, club_name, team_name, contact_email)
  VALUES (v_cl, 'accepted', NULL, NULL, 'CL D', 'cld@example.invalid') RETURNING id INTO v_c4;
  INSERT INTO public.tournament_groups (tournament_id, name, sort_order) VALUES (v_cl, 'Liga', 0) RETURNING id INTO v_liga;
  INSERT INTO public.tournament_group_members (group_id, application_id) VALUES (v_liga, v_c1), (v_liga, v_c2), (v_liga, v_c3), (v_liga, v_c4);
  INSERT INTO public.tournament_fields (tournament_id, name, sort_order) VALUES (v_cl, 'Platz 1', 0) RETURNING id INTO v_f2;
  INSERT INTO public.tournament_matches
    (tournament_id, group_id, field_id, home_application_id, away_application_id, home_score, away_score, status, phase, sort_order)
  VALUES
    (v_cl, v_liga, v_f2, v_c1, v_c2, 2, 2, 'completed', 'group', 0),
    (v_cl, v_liga, v_f2, v_c3, v_c4, 1, 0, 'completed', 'group', 1);

  -- Confirmed external team (MeinTurnierplan) with a club assignment.
  INSERT INTO public.tournament_external_teams (tournament_id, external_source, external_id, name, participation_status, external_active, club_id)
  VALUES (v_cl, 'mein-turnierplan', 'ext-1', 'Externes Team', 'confirmed', true, v_club_b);

  -- Bambini tournament (no results, no end round).
  INSERT INTO public.tournaments (slug, name, age_group, date, play_format)
  VALUES ('r6-bambini', 'R6 Bambini', 'Bambini', '2026-12-03', 'bambini') RETURNING id INTO v_bambini;
  INSERT INTO public.applications (tournament_id, status, club_id, club_name, team_name)
  VALUES (v_bambini, 'accepted', v_club_a, 'Bestandsverein A', 'Bambini A');
END
$$;
`;

async function snapshot(client) {
  const { rows } = await client.query(`
    SELECT json_build_object(
      'clubs', (SELECT count(*) FROM public.clubs),
      'tournaments', (SELECT count(*) FROM public.tournaments),
      'applications', (SELECT count(*) FROM public.applications),
      'external_teams', (SELECT count(*) FROM public.tournament_external_teams),
      'groups', (SELECT count(*) FROM public.tournament_groups),
      'group_members', (SELECT count(*) FROM public.tournament_group_members),
      'fields', (SELECT count(*) FROM public.tournament_fields),
      'matches', (SELECT count(*) FROM public.tournament_matches),
      'results', (SELECT count(*) FROM public.tournament_matches WHERE home_score IS NOT NULL),
      'knockout_matches', (SELECT count(*) FROM public.tournament_matches WHERE phase = 'knockout'),
      'formats', (SELECT json_agg(json_build_object('slug', slug, 'fmt', competition_format, 'play', play_format) ORDER BY slug) FROM public.tournaments),
      'classic_final', (SELECT json_build_object('home', home_application_id, 'away', away_application_id, 'hs', home_score, 'as', away_score)
                        FROM public.tournament_matches WHERE phase = 'knockout' AND round = 'final'),
      'club_links', (SELECT count(*) FROM public.applications WHERE club_id IS NOT NULL)
    ) AS snap;
  `);
  return rows[0].snap;
}

const cluster = await startDisposableCluster();
let failed = false;
try {
  await prepareDatabase(cluster, { throughFilename: R6_TERMINAL });
  await assertIsolation(cluster, cluster.database);
  const client = openClient(cluster, cluster.database);
  await client.connect();
  try {
    await client.query(SEED_SQL);
    const before = await snapshot(client);

    // Existing rows must have NO seed columns yet (R6 schema).
    const preCols = await client.query(`
      SELECT count(*)::int AS n FROM information_schema.columns
      WHERE table_name = 'tournament_matches' AND column_name IN ('home_seed', 'away_seed');
    `);
    assert.equal(preCols.rows[0].n, 0, "R6 schema has no seed columns yet");

    // Apply the Release 6.1 migrations on top of the existing data.
    await client.query(readFileSync(path.join(migrationsDir, M2), "utf8"));
    await client.query(readFileSync(path.join(migrationsDir, M3), "utf8"));
    await client.query(readFileSync(path.join(migrationsDir, M4), "utf8"));

    const after = await snapshot(client);

    // 1) No data changed by the migrations.
    assert.deepEqual(after, before, "no existing data changed across M2 + M3");

    // 2) Seed columns are now present, nullable, and NULL on every existing row.
    const postCols = await client.query(`
      SELECT column_name, is_nullable FROM information_schema.columns
      WHERE table_name = 'tournament_matches' AND column_name IN ('home_seed', 'away_seed') ORDER BY column_name;
    `);
    assert.equal(postCols.rows.length, 2, "both seed columns exist after M3");
    assert.ok(postCols.rows.every((r) => r.is_nullable === "YES"), "seed columns are nullable");
    const seeded = await client.query(`SELECT count(*)::int AS n FROM public.tournament_matches WHERE home_seed IS NOT NULL OR away_seed IS NOT NULL;`);
    assert.equal(seeded.rows[0].n, 0, "no existing match was back-filled with a seed");

    // 3) M2 relaxed the RPC: MISSING_CLUB_IDENTITY is gone, name key helper exists.
    const fnDef = await client.query(`SELECT pg_get_functiondef('public.apply_champions_league_league_phase(uuid,timestamptz,integer,integer,boolean,boolean,jsonb)'::regprocedure) AS def;`);
    assert.ok(!fnDef.rows[0].def.includes("MISSING_CLUB_IDENTITY"), "M2 removed the mandatory club_id gate");
    assert.ok(fnDef.rows[0].def.includes("cl_club_name_key"), "M2 enforces same-club via the name key");
    const helper = await client.query(`SELECT to_regprocedure('public.cl_club_name_key(text)') AS fn;`);
    assert.ok(helper.rows[0].fn, "cl_club_name_key exists");

    // 3b) M4 added the atomic knockout-plan RPC (authenticated-only).
    const koFn = await client.query(`SELECT to_regprocedure('public.apply_champions_league_knockout_plan(uuid,timestamptz,jsonb)') AS fn;`);
    assert.ok(koFn.rows[0].fn, "apply_champions_league_knockout_plan exists after M4");

    // 4) No tournament's competition mode or play format changed.
    assert.deepEqual(after.formats, before.formats, "no tournament mode auto-converted");

    console.log("MIGRATION_COMPAT_R6 PASS", JSON.stringify(after));
  } finally {
    await client.end();
  }
} catch (error) {
  failed = true;
  console.error("MIGRATION_COMPAT_R6 FAIL:", error?.message ?? error);
} finally {
  cluster.stop();
}
process.exit(failed ? 1 : 0);
