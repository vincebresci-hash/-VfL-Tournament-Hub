import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  ADMIN_TOURNAMENT_SERIES_FILTERS,
  DEFAULT_ADMIN_TOURNAMENT_FILTERS,
  filterAdminTournamentList,
  buildAdminTournamentListItem,
} from "@/lib/admin-tournament-filters";
import {
  getAdminTournamentFiltersSnapshot,
  resetAdminTournamentFiltersSnapshotCache,
  writeAdminTournamentFilters,
} from "@/lib/admin-tournament-filters-store";
import {
  inferTournamentImageSeries,
  isBrandedSeriesTournamentImageSrc,
  isJuniorinnenSommercupTournamentImageSrc,
  isNlzCupTournamentImageSrc,
  isSommercupTournamentImageSrc,
  resolveTournamentCardImageSrc,
  TOURNAMENT_IMAGES,
  tournamentImagesByCategory,
} from "@/data/tournament-images";

function readWebpDimensions(bytes) {
  const chunk = bytes.subarray(12, 16).toString("ascii");
  if (chunk === "VP8X") {
    return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
  }
  if (chunk === "VP8 ") {
    return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === "VP8L") {
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  throw new Error(`unsupported webp chunk ${chunk}`);
}

test("Release 7.0.5 registry exposes Juniorinnen Sommercup as fifth category", () => {
  assert.deepEqual(tournamentImagesByCategory().map((group) => group.category), [
    "standard",
    "ksk",
    "sommercup",
    "nlz-cup",
    "juniorinnen-sommercup",
    "sponsor-cup",
  ]);
  const juniorinnen = TOURNAMENT_IMAGES.filter(
    (image) => image.category === "juniorinnen-sommercup",
  );
  assert.equal(juniorinnen.length, 2);
  assert.deepEqual(
    juniorinnen.map((image) => ({ id: image.id, src: image.src, label: image.label })),
    [
      {
        id: "juniorinnen-sommercup-u11",
        src: "/juniorinnen-sommercup-u11.webp",
        label: "U11 Juniorinnen – Sommercup 2027",
      },
      {
        id: "juniorinnen-sommercup-u13",
        src: "/juniorinnen-sommercup-u13.webp",
        label: "U13 Juniorinnen – Sommercup 2027",
      },
    ],
  );
  assert.equal(isJuniorinnenSommercupTournamentImageSrc("/juniorinnen-sommercup-u11.webp"), true);
  assert.equal(isJuniorinnenSommercupTournamentImageSrc("/sommercup-u11.webp"), false);
  assert.equal(isSommercupTournamentImageSrc("/juniorinnen-sommercup-u11.webp"), false);
  assert.equal(isNlzCupTournamentImageSrc("/juniorinnen-sommercup-u13.webp"), false);
  assert.equal(isBrandedSeriesTournamentImageSrc("/juniorinnen-sommercup-u13.webp"), true);
  assert.equal(
    inferTournamentImageSeries({
      imageUrl: "/juniorinnen-sommercup-u13.webp",
      name: "Whatever",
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
  // Name with both juniorinnen + sommercup must prefer Juniorinnen series.
  assert.equal(
    inferTournamentImageSeries({
      imageUrl: null,
      name: "Juniorinnen Sommercup U13",
    }),
    "juniorinnen-sommercup",
  );
  assert.ok(
    ADMIN_TOURNAMENT_SERIES_FILTERS.some((entry) => entry.value === "juniorinnen-sommercup"),
  );
});

test("Release 7.0.5 Juniorinnen WebPs are 4:3 optimized without remapping", async () => {
  for (const age of [11, 13]) {
    const src = `/juniorinnen-sommercup-u${age}.webp`;
    const bytes = await readFile(new URL(`../../public${src}`, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF");
    assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP");
    assert.ok(bytes.length < 300_000, src);
    const { width, height } = readWebpDimensions(bytes);
    assert.equal(width, 1448);
    assert.equal(height, 1086);
    assert.equal(Number((width / height).toFixed(3)), 1.333);
    assert.equal(resolveTournamentCardImageSrc(src), src);
  }
});

test("Release 7.0.5 does not alter Standard/KSK/Sommercup/NLZ assets", async () => {
  const untouched = {
    "u11.webp": "0517982a1b4ee2c3c5bed53843de50892400e82d0460f0dc4117638b44543548",
    "sommercup-u11.webp": null,
    "nlz-cup-u13.webp": null,
    "ksk-u11.webp": null,
  };
  const u11 = await readFile(new URL("../../public/u11.webp", import.meta.url));
  assert.equal(
    createHash("sha256").update(u11).digest("hex"),
    untouched["u11.webp"],
  );
  for (const name of ["sommercup-u11.webp", "nlz-cup-u13.webp", "ksk-u11.webp"]) {
    const bytes = await readFile(new URL(`../../public/${name}`, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF", name);
    assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP", name);
  }
  assert.equal(resolveTournamentCardImageSrc("/ksk-u11.webp"), "/ksk-u11-card.webp");
  assert.equal(resolveTournamentCardImageSrc("/sommercup-u11.webp"), "/sommercup-u11.webp");
  assert.equal(resolveTournamentCardImageSrc("/nlz-cup-u13.webp"), "/nlz-cup-u13.webp");
});

test("Release 7.0.5 admin series filter + getSnapshot regression remain stable", () => {
  resetAdminTournamentFiltersSnapshotCache();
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

  const first = getAdminTournamentFiltersSnapshot(storage);
  assert.equal(first, DEFAULT_ADMIN_TOURNAMENT_FILTERS);

  writeAdminTournamentFilters(
    {
      ...DEFAULT_ADMIN_TOURNAMENT_FILTERS,
      series: "juniorinnen-sommercup",
      query: "juniorinnen",
    },
    storage,
  );
  const afterWrite = getAdminTournamentFiltersSnapshot(storage);
  const afterWriteAgain = getAdminTournamentFiltersSnapshot(storage);
  assert.equal(afterWrite.series, "juniorinnen-sommercup");
  assert.equal(afterWrite.query, "juniorinnen");
  assert.equal(Object.is(afterWrite, afterWriteAgain), true);

  const item = buildAdminTournamentListItem(
    {
      id: "j1",
      slug: "juniorinnen-u11",
      name: "U11 Juniorinnen Sommercup 2027",
      ageGroup: "U11",
      date: "2027-07-25",
      location: "Kirchheim",
      status: "active",
      maxTeams: 12,
      description: null,
      imageUrl: "/juniorinnen-sommercup-u11.webp",
      startTime: "09:00",
      endTime: null,
      address: null,
      shortDescription: null,
      birthYear: 2016,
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
    {
      confirmedTeams: 2,
      availableSlots: 10,
      applicationsCount: 2,
      waitlistCount: 0,
      newCount: 0,
      underReviewCount: 0,
      isFull: false,
    },
  );

  const filtered = filterAdminTournamentList([item], {
    ...DEFAULT_ADMIN_TOURNAMENT_FILTERS,
    series: "juniorinnen-sommercup",
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].tournament.id, "j1");
});
