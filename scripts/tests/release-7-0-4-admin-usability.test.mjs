import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  ADMIN_TOURNAMENT_FILTERS_STORAGE_KEY,
  areAdminTournamentFiltersDefault,
  buildAdminTournamentListItem,
  DEFAULT_ADMIN_TOURNAMENT_FILTERS,
  filterAdminTournamentList,
  parseStoredAdminTournamentFilters,
  sortAdminTournamentList,
} from "@/lib/admin-tournament-filters";
import {
  getAdminTournamentFiltersSnapshot,
  resetAdminTournamentFiltersSnapshotCache,
  writeAdminTournamentFilters,
} from "@/lib/admin-tournament-filters-store";
import {
  inferTournamentImageSeries,
  isBrandedSeriesTournamentImageSrc,
  isNlzCupTournamentImageSrc,
  isSommercupTournamentImageSrc,
  TOURNAMENT_IMAGES,
  tournamentImagesByCategory,
} from "@/data/tournament-images";
import { scheduleClearEnabled, scheduleEditingEnabled } from "@/lib/schedule/league-admin-preview";

test("Release 7.0.4 image registry exposes Sommercup + NLZ-Cup categories", () => {
  assert.deepEqual(
    tournamentImagesByCategory().map((group) => group.category),
    ["standard", "ksk", "sommercup", "nlz-cup", "juniorinnen-sommercup", "sponsor-cup"],
  );
  assert.equal(
    TOURNAMENT_IMAGES.filter((image) => image.category === "sommercup").length,
    9,
  );
  assert.equal(
    TOURNAMENT_IMAGES.filter((image) => image.category === "nlz-cup").length,
    1,
  );
  assert.equal(
    TOURNAMENT_IMAGES.filter((image) => image.category === "juniorinnen-sommercup").length,
    2,
  );
  assert.equal(isSommercupTournamentImageSrc("/sommercup-u12.webp"), true);
  assert.equal(isSommercupTournamentImageSrc("/ksk-u12.webp"), false);
  assert.equal(isNlzCupTournamentImageSrc("/nlz-cup-u13.webp"), true);
  assert.equal(isNlzCupTournamentImageSrc("/sommercup-u13.webp"), false);
  assert.equal(isBrandedSeriesTournamentImageSrc("/nlz-cup-u13.webp"), true);
  assert.equal(isBrandedSeriesTournamentImageSrc("/juniorinnen-sommercup-u11.webp"), true);
  assert.equal(
    inferTournamentImageSeries({ imageUrl: "/sommercup-u9.webp", name: "U9 Test" }),
    "sommercup",
  );
  assert.equal(
    inferTournamentImageSeries({ imageUrl: "/u9.webp", name: "Sommercup U9 2027" }),
    "sommercup",
  );
  assert.equal(
    inferTournamentImageSeries({ imageUrl: "/u8.webp", name: "Sommerspieltag 2027 U8" }),
    "sommercup",
  );
  assert.equal(
    inferTournamentImageSeries({ imageUrl: "/nlz-cup-u13.webp", name: "U13 Quali" }),
    "nlz-cup",
  );
  assert.equal(
    inferTournamentImageSeries({ imageUrl: "/u13.webp", name: "NLZ-Cup Quali U13" }),
    "nlz-cup",
  );
  assert.equal(
    inferTournamentImageSeries({
      imageUrl: "/juniorinnen-sommercup-u11.webp",
      name: "U11 Test",
    }),
    "juniorinnen-sommercup",
  );
  assert.equal(
    inferTournamentImageSeries({
      imageUrl: "/u11.webp",
      name: "U11 Juniorinnen Sommercup 2027",
    }),
    "juniorinnen-sommercup",
  );
  assert.equal(
    inferTournamentImageSeries({ imageUrl: "/ksk-u9.webp", name: "U9" }),
    "ksk",
  );
  assert.equal(
    TOURNAMENT_IMAGES.find((image) => image.id === "sommercup-u8")?.label,
    "Sommerspieltag 2027 U8",
  );
  assert.equal(
    TOURNAMENT_IMAGES.find((image) => image.id === "nlz-cup-u13")?.label,
    "U13 Quali-Turnier zum NLZ-Cup 2027",
  );
  assert.equal(
    TOURNAMENT_IMAGES.find((image) => image.id === "juniorinnen-sommercup-u13")?.label,
    "U13 Juniorinnen – Sommercup 2027",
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

test("Release 7.0.4 schedule clear policy: classic/CL OK, mode mismatch blocked, generate stays classic-only", () => {
  // Classic without mode mismatch → clear OK (scores/live/completed still gated by C6-B UI/server).
  assert.equal(scheduleClearEnabled("round-robin", "round-robin"), true);
  assert.equal(scheduleClearEnabled("groups-knockout", "groups-knockout"), true);
  assert.equal(scheduleEditingEnabled("round-robin", "round-robin"), true);

  // CL saved, no mode mismatch → clear OK; Direkt generieren stays classic-only.
  assert.equal(scheduleClearEnabled("champions-league", "champions-league"), true);
  assert.equal(scheduleEditingEnabled("champions-league", "champions-league"), false);

  // Mode mismatch → clear blocked (confirm cancel leaves schedule unchanged; OK delete is UI confirm).
  assert.equal(scheduleClearEnabled("champions-league", "groups-knockout"), false);
  assert.equal(scheduleClearEnabled("groups-knockout", "champions-league"), false);
  assert.equal(scheduleClearEnabled("round-robin", "champions-league"), false);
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

test("Release 7.0.4 filter getSnapshot stays referentially stable after write (useSyncExternalStore)", async () => {
  // Documents the pre-fix crash: parseStored* returns a new object every call.
  const raw = JSON.stringify({
    ...DEFAULT_ADMIN_TOURNAMENT_FILTERS,
    query: "kirchheim",
  });
  const parsedA = parseStoredAdminTournamentFilters(raw);
  const parsedB = parseStoredAdminTournamentFilters(raw);
  assert.ok(parsedA);
  assert.ok(parsedB);
  assert.notEqual(
    parsedA,
    parsedB,
    "naive JSON.parse+map must not be used directly as useSyncExternalStore getSnapshot",
  );

  const memory = new Map();
  const storage = {
    getItem(key) {
      return memory.has(key) ? memory.get(key) : null;
    },
    setItem(key, value) {
      memory.set(key, String(value));
    },
    removeItem(key) {
      memory.delete(key);
    },
  };

  resetAdminTournamentFiltersSnapshotCache();
  const emptyA = getAdminTournamentFiltersSnapshot(storage);
  const emptyB = getAdminTournamentFiltersSnapshot(storage);
  assert.equal(emptyA, emptyB);
  assert.equal(emptyA, DEFAULT_ADMIN_TOURNAMENT_FILTERS);

  writeAdminTournamentFilters(
    { ...DEFAULT_ADMIN_TOURNAMENT_FILTERS, query: "kirchheim", series: "sommercup" },
    storage,
  );
  assert.equal(memory.get(ADMIN_TOURNAMENT_FILTERS_STORAGE_KEY)?.includes("kirchheim"), true);

  const writtenA = getAdminTournamentFiltersSnapshot(storage);
  const writtenB = getAdminTournamentFiltersSnapshot(storage);
  assert.equal(writtenA, writtenB, "getSnapshot must return the same reference while storage unchanged");
  assert.equal(writtenA.query, "kirchheim");
  assert.equal(writtenA.series, "sommercup");

  // Simulate React's store-consistency check: consecutive getSnapshot calls must be Object.is-equal.
  assert.equal(Object.is(writtenA, getAdminTournamentFiltersSnapshot(storage)), true);

  writeAdminTournamentFilters(DEFAULT_ADMIN_TOURNAMENT_FILTERS, storage);
  const resetA = getAdminTournamentFiltersSnapshot(storage);
  const resetB = getAdminTournamentFiltersSnapshot(storage);
  assert.equal(resetA, resetB);
  assert.equal(resetA.query, "");
  assert.equal(areAdminTournamentFiltersDefault(resetA), true);

  const boardSource = await readFile(
    new URL("../../src/components/admin/TournamentsAdminBoard.tsx", import.meta.url),
    "utf8",
  );
  assert.match(boardSource, /getAdminTournamentFiltersSnapshot/);
  assert.match(boardSource, /writeAdminTournamentFilters/);
  assert.doesNotMatch(
    boardSource,
    /parseStoredAdminTournamentFilters\(\s*window\.sessionStorage/,
    "board must not parse sessionStorage inline inside getSnapshot",
  );
});
