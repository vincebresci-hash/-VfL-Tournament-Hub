/**
 * Release 7.0.1 — concrete Normannia / VfL Kirchheim identity regression.
 *
 * Reproduces the production-shaped failure:
 * - correct club_id + Normannia club logo
 * - wrongly stored application.club_name / team_name still saying "VfL Kirchheim…"
 *
 * Root cause of the wrong public label before the hotfix:
 * mergeTournamentParticipants / assignTeamDisplayNames used the stored club_name
 * string. With club_name="VfL Kirchheim" the team shared identity with real
 * Kirchheim teams and was numbered into "VfL Kirchheim 3".
 *
 * Fix path under test: when club_id is present, callers must pass the canonical
 * clubs.name as clubName (see tournament-participants-queries.ts). Then
 * deriveTeamDisplayName replaces the unrelated stored team_name with the club.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { deriveTeamDisplayName } from "../../src/lib/schedule/team-display-name.ts";
import { assignTeamDisplayNames } from "../../src/lib/schedule/team-numbering.ts";
import { mergeTournamentParticipants } from "../../src/lib/tournament-participants.ts";
import { rosterTeamMap } from "../../src/lib/live/live-standings.ts";

const NORMANNIA_CLUB_ID = "club-normannia-gmuend";
const KIRCHHEIM_CLUB_ID = "club-vfl-kirchheim";
const NORMANNIA_CANONICAL = "1. FC Normannia Gmünd";
const NORMANNIA_LOGO = "https://cdn.example.test/clubs/normannia.png";
const KIRCHHEIM_LOGO = "https://cdn.example.test/clubs/kirchheim.png";

test("wrong stored VfL Kirchheim team_name is replaced when canonical clubName is Normannia", () => {
  assert.equal(
    deriveTeamDisplayName({
      clubName: "VfL Kirchheim",
      teamName: "VfL Kirchheim 3",
    }),
    "VfL Kirchheim 3",
    "legacy path: stored club_name causes the wrong public label",
  );

  assert.equal(
    deriveTeamDisplayName({
      clubName: NORMANNIA_CANONICAL,
      teamName: "VfL Kirchheim 3",
    }),
    NORMANNIA_CANONICAL,
    "hotfix path: canonical clubs.name wins over unrelated stored team_name",
  );
});

test("Normannia keeps individual name and Kirchheim same-club numbering stays intact", () => {
  const labels = assignTeamDisplayNames([
    {
      participantId: "app-kirchheim-1",
      clubId: KIRCHHEIM_CLUB_ID,
      clubName: "VfL Kirchheim",
      teamName: "VfL Kirchheim I",
    },
    {
      participantId: "app-kirchheim-2",
      clubId: KIRCHHEIM_CLUB_ID,
      clubName: "VfL Kirchheim",
      teamName: "VfL Kirchheim II",
    },
    {
      participantId: "app-normannia",
      clubId: NORMANNIA_CLUB_ID,
      clubName: NORMANNIA_CANONICAL,
      teamName: "VfL Kirchheim 3",
    },
  ]);

  assert.equal(labels["app-normannia"], NORMANNIA_CANONICAL);
  assert.match(labels["app-kirchheim-1"], /^VfL Kirchheim/);
  assert.match(labels["app-kirchheim-2"], /^VfL Kirchheim/);
  assert.notEqual(labels["app-kirchheim-1"], labels["app-kirchheim-2"]);
  assert.ok(!Object.values(labels).some((label) => /Normannia/.test(label) && /Kirchheim/.test(label)));
});

test("Release 7.0.2: distinct club_ids stay unmerged even with wrong shared club_name", () => {
  const labels = assignTeamDisplayNames([
    {
      participantId: "app-kirchheim-1",
      clubId: KIRCHHEIM_CLUB_ID,
      clubName: "VfL Kirchheim",
      teamName: "VfL Kirchheim I",
    },
    {
      participantId: "app-kirchheim-2",
      clubId: KIRCHHEIM_CLUB_ID,
      clubName: "VfL Kirchheim",
      teamName: "VfL Kirchheim II",
    },
    {
      participantId: "app-normannia",
      clubId: NORMANNIA_CLUB_ID,
      // Intentionally wrong denormalized club_name — RPC/canonical path fixes display;
      // identity must still refuse to number this into "VfL Kirchheim 3".
      clubName: "VfL Kirchheim",
      teamName: "1.FC Normannia Gmünd",
    },
  ]);

  assert.match(labels["app-kirchheim-1"], /^VfL Kirchheim [12]$/);
  assert.match(labels["app-kirchheim-2"], /^VfL Kirchheim [12]$/);
  assert.notEqual(labels["app-kirchheim-1"], labels["app-kirchheim-2"]);
  assert.notEqual(labels["app-normannia"], "VfL Kirchheim 3");
  assert.ok(
    !/^VfL Kirchheim \d+$/.test(labels["app-normannia"]),
    "Normannia must not enter Kirchheim same-club numbering via wrong club_name",
  );
});

test("mergeTournamentParticipants reproduces the bug without canonical clubName and fixes it with canonical clubName", () => {
  const buggy = mergeTournamentParticipants({
    applications: [
      {
        id: "app-kirchheim-1",
        clubName: "VfL Kirchheim",
        teamName: "VfL Kirchheim I",
        ageGroup: "U12",
        birthYear: 2014,
        clubId: KIRCHHEIM_CLUB_ID,
        clubLogoUrl: KIRCHHEIM_LOGO,
      },
      {
        id: "app-kirchheim-2",
        clubName: "VfL Kirchheim",
        teamName: "VfL Kirchheim II",
        ageGroup: "U12",
        birthYear: 2014,
        clubId: KIRCHHEIM_CLUB_ID,
        clubLogoUrl: KIRCHHEIM_LOGO,
      },
      {
        id: "app-normannia",
        // Wrong denormalized strings as observed in the production feedback case.
        clubName: "VfL Kirchheim",
        teamName: "VfL Kirchheim 3",
        ageGroup: "U12",
        birthYear: 2014,
        clubId: NORMANNIA_CLUB_ID,
        clubLogoUrl: NORMANNIA_LOGO,
      },
    ],
    externalTeams: [],
  });

  const buggyNormannia = buggy.find((row) => row.applicationId === "app-normannia");
  assert.ok(buggyNormannia);
  assert.equal(buggyNormannia.clubId, NORMANNIA_CLUB_ID);
  assert.equal(buggyNormannia.logoUrl, NORMANNIA_LOGO);
  assert.match(
    buggyNormannia.displayName,
    /VfL Kirchheim/,
    "without canonical clubs.name the wrong VfL Kirchheim label is what surfaces",
  );
  assert.ok(!/Normannia/i.test(buggyNormannia.displayName));

  const fixed = mergeTournamentParticipants({
    applications: [
      {
        id: "app-kirchheim-1",
        clubName: "VfL Kirchheim",
        teamName: "VfL Kirchheim I",
        ageGroup: "U12",
        birthYear: 2014,
        clubId: KIRCHHEIM_CLUB_ID,
        clubLogoUrl: KIRCHHEIM_LOGO,
      },
      {
        id: "app-kirchheim-2",
        clubName: "VfL Kirchheim",
        teamName: "VfL Kirchheim II",
        ageGroup: "U12",
        birthYear: 2014,
        clubId: KIRCHHEIM_CLUB_ID,
        clubLogoUrl: KIRCHHEIM_LOGO,
      },
      {
        id: "app-normannia",
        // Query layer substitutes clubs.name when club_id is set.
        clubName: NORMANNIA_CANONICAL,
        teamName: "VfL Kirchheim 3",
        ageGroup: "U12",
        birthYear: 2014,
        clubId: NORMANNIA_CLUB_ID,
        clubLogoUrl: NORMANNIA_LOGO,
      },
    ],
    externalTeams: [],
  });

  const fixedNormannia = fixed.find((row) => row.applicationId === "app-normannia");
  assert.ok(fixedNormannia);
  assert.equal(fixedNormannia.displayName, NORMANNIA_CANONICAL);
  assert.equal(fixedNormannia.clubName, NORMANNIA_CANONICAL);
  assert.equal(fixedNormannia.teamName, "VfL Kirchheim 3", "stored team_name remains untouched");
  assert.equal(fixedNormannia.logoUrl, NORMANNIA_LOGO);

  const kirchheim = fixed.filter((row) => row.clubId === KIRCHHEIM_CLUB_ID);
  assert.equal(kirchheim.length, 2);
  assert.ok(kirchheim.every((row) => row.displayName.startsWith("VfL Kirchheim")));
  assert.notEqual(kirchheim[0].displayName, kirchheim[1].displayName);

  const liveMap = rosterTeamMap(
    fixed.map((participant) => ({
      applicationId: participant.applicationId,
      externalTeamId: participant.externalTeamId,
      displayName: participant.displayName,
      clubName: participant.clubName,
      teamName: participant.teamName,
      ageGroup: participant.ageGroup,
      birthYear: participant.birthYear,
      groupId: participant.groupId,
      groupName: participant.groupName,
      groupSortOrder: null,
      logoUrl: participant.logoUrl,
    })),
  );
  assert.equal(liveMap.get("app-normannia")?.label, NORMANNIA_CANONICAL);
});

test("participant query layer prefers clubs.name whenever club_id is present", () => {
  const source = readFileSync(
    new URL("../../src/lib/db/tournament-participants-queries.ts", import.meta.url),
    "utf8",
  );
  assert.match(source, /loadClubIdentityMap/);
  assert.match(
    source,
    /rpc\("club_public_identity"/,
    "public paths must resolve identity via SECURITY DEFINER RPC (clubs RLS)",
  );
  assert.match(
    source,
    /clubId \? clubIdentity\.get\(clubId\)\?\.name/,
    "applications must prefer canonical clubs.name",
  );
  assert.match(
    source,
    /clubId\s*\?\s*\(clubIdentity\.get\(clubId\)\?\.name/,
    "external teams must prefer canonical clubs.name",
  );
});

test("Release 7.0.2 club_public_identity migration stays narrowly scoped", () => {
  const migration = readFileSync(
    new URL(
      "../../supabase/migrations/20261205120000_club_public_identity.sql",
      import.meta.url,
    ),
    "utf8",
  );
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.club_public_identity/);
  assert.match(migration, /SECURITY DEFINER/);
  assert.match(migration, /SET search_path = public/);
  assert.match(migration, /can_view_archived_tournament/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.club_public_identity\(uuid\[\]\) TO anon, authenticated/);
  assert.doesNotMatch(
    migration,
    /DISABLE ROW LEVEL SECURITY/i,
    "must not disable RLS",
  );
  assert.doesNotMatch(
    migration,
    /CREATE POLICY[\s\S]*ON public\.clubs[\s\S]*TO anon/i,
    "must not add blanket public SELECT on clubs",
  );
  assert.ok(
    !/RETURNS TABLE \([\s\S]*?(city|website|contact_phone|created_by)/i.test(migration),
    "must not expose private club columns",
  );
});
