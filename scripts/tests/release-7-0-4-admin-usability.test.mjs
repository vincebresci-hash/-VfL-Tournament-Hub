import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  areAdminTournamentFiltersDefault,
  buildAdminTournamentListItem,
  DEFAULT_ADMIN_TOURNAMENT_FILTERS,
  filterAdminTournamentList,
  sortAdminTournamentList,
} from "@/lib/admin-tournament-filters";
import {
  inferTournamentImageSeries,
  isSommercupTournamentImageSrc,
  TOURNAMENT_IMAGES,
  tournamentImagesByCategory,
} from "@/data/tournament-images";
import { scheduleClearEnabled, scheduleEditingEnabled } from "@/lib/schedule/league-admin-preview";

test("Release 7.0.4 image registry exposes Sommercup as third category", () => {
  assert.deepEqual(
    tournamentImagesByCategory().map((group) => group.category),
    ["standard", "ksk", "sommercup"],
  );
  assert.equal(
    TOURNAMENT_IMAGES.filter((image) => image.category === "sommercup").length,
    9,
  );
  assert.equal(isSommercupTournamentImageSrc("/sommercup-u12.webp"), true);
  assert.equal(isSommercupTournamentImageSrc("/ksk-u12.webp"), false);
  assert.equal(
    inferTournamentImageSeries({ imageUrl: "/sommercup-u9.webp", name: "U9 Test" }),
    "sommercup",
  );
  assert.equal(
    inferTournamentImageSeries({ imageUrl: "/u9.webp", name: "Sommercup U9 2027" }),
    "sommercup",
  );
  assert.equal(
    inferTournamentImageSeries({ imageUrl: "/ksk-u9.webp", name: "U9" }),
    "ksk",
  );
});

test("Release 7.0.4 admin tournament filters combine search, series and free slots", () => {
  const base = {
    confirmedTeams: 4,
    availableSlots: 2,
    applicationsCount: 6,
    waitlistCount: 0,
    newCount: 1,
    underReviewCount: 0,
    isFull: false,
  };

  const items = [
    buildAdminTournamentListItem(
      {
        id: "1",
        slug: "sommercup-u10",
        name: "Sommercup U10",
        ageGroup: "U10",
        date: "2027-06-12",
        location: "Kirchheim",
        status: "active",
        maxTeams: 12,
        description: null,
        imageUrl: "/sommercup-u10.webp",
        startTime: "09:00",
        endTime: null,
        address: null,
        shortDescription: null,
        birthYear: 2017,
        waitlistEnabled: true,
        allowMultipleTeams: false,
        applicationsOpen: true,
        applicationStart: null,
        applicationDeadline: null,
        archivedAt: null,
        livePublishedAt: null,
        matchDurationMinutes: 12,
        breakMinutes: 3,
        minimumRestMinutes: 30,
        lunchBreakStart: null,
        lunchBreakEnd: null,
        playFormat: null,
        playingTime: null,
        pitchFormat: null,
        entryFee: null,
        travelInfo: null,
        changingRooms: null,
        catering: null,
        teamInfo: null,
        meinTurnierplanUrl: null,
        meinTurnierplanEnabled: false,
        meinTurnierplanLabel: null,
        meinTurnierplanEmbedUrl: null,
        liveDataSource: "hub",
        meinTurnierplanTournamentId: null,
        meinTurnierplanMatchesWidgetUrl: null,
        meinTurnierplanTableWidgetUrl: null,
        publicScheduleNote: null,
        publicLiveNote: null,
      },
      base,
    ),
    buildAdminTournamentListItem(
      {
        id: "2",
        slug: "ksk-u12",
        name: "KSK U12",
        ageGroup: "U12",
        date: "2026-01-10",
        location: "Halle",
        status: "completed",
        maxTeams: 8,
        description: null,
        imageUrl: "/ksk-u12.webp",
        startTime: "10:00",
        endTime: null,
        address: null,
        shortDescription: null,
        birthYear: 2014,
        waitlistEnabled: false,
        allowMultipleTeams: false,
        applicationsOpen: false,
        applicationStart: null,
        applicationDeadline: null,
        archivedAt: null,
        livePublishedAt: null,
        matchDurationMinutes: 12,
        breakMinutes: 3,
        minimumRestMinutes: 30,
        lunchBreakStart: null,
        lunchBreakEnd: null,
        playFormat: null,
        playingTime: null,
        pitchFormat: null,
        entryFee: null,
        travelInfo: null,
        changingRooms: null,
        catering: null,
        teamInfo: null,
        meinTurnierplanUrl: null,
        meinTurnierplanEnabled: false,
        meinTurnierplanLabel: null,
        meinTurnierplanEmbedUrl: null,
        liveDataSource: "hub",
        meinTurnierplanTournamentId: null,
        meinTurnierplanMatchesWidgetUrl: null,
        meinTurnierplanTableWidgetUrl: null,
        publicScheduleNote: null,
        publicLiveNote: null,
      },
      { ...base, availableSlots: 0, isFull: true },
    ),
  ];

  const filtered = filterAdminTournamentList(items, {
    ...DEFAULT_ADMIN_TOURNAMENT_FILTERS,
    query: "kirchheim",
    series: "sommercup",
    freeSlotsOnly: true,
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].tournament.id, "1");

  const sorted = sortAdminTournamentList(items, "datetime");
  assert.equal(sorted[0].tournament.id, "1", "upcoming sommercup before past ksk");
  assert.equal(areAdminTournamentFiltersDefault(DEFAULT_ADMIN_TOURNAMENT_FILTERS), true);
});

test("Release 7.0.4 CL schedule clear is enabled while Direkt generieren stays classic-only", () => {
  assert.equal(scheduleEditingEnabled("champions-league", "champions-league"), false);
  assert.equal(scheduleClearEnabled("champions-league", "champions-league"), true);
  assert.equal(scheduleClearEnabled("champions-league", "groups-knockout"), false);
});

test("Release 7.0.4 schedule board surfaces delete disabled reason and CL clear path", async () => {
  const board = await readFile(
    new URL("../../src/components/admin/TournamentScheduleBoard.tsx", import.meta.url),
    "utf8",
  );
  assert.match(board, /scheduleClearEnabled/);
  assert.match(board, /deleteScheduleAllowed/);
  assert.match(board, /schedule-delete-disabled-hint/);
  assert.match(board, /Ein gespeicherter Ligaplan ohne Ergebnisse kann hier gelöscht werden/);
  assert.match(board, /disabled=\{pending \|\| previewLoading \|\| !generateAllowed\}/);
});
