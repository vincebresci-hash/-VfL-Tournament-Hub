import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  KSK_CARD_IMAGE_BY_SQUARE_SRC,
  isKskCardLandscapeImageSrc,
  resolveImageAfterAgeGroupChange,
  resolveTournamentCardImageSrc,
  TOURNAMENT_IMAGES,
  tournamentImagesByCategory,
} from "@/data/tournament-images";
import { ageGroupImageSrc } from "@/data/tournaments";
import { AGE_GROUPS } from "@/types/tournament";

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

const ORIGINAL_STANDARD_SHA256 = {
  "u7.webp": "becb1ab9096cde775b4e81415afc2f4e00355c0cc7cace980b1767676e1829fd",
  "u8.webp": "7ded9216f5b901ba87bdedaf2d8dd6e8587191554e36a805d97f1f1bd4351337",
  "u9.webp": "537b6eccbb22af9c02cb9a82db1297ddae051a63a3dad98ea32df441a6b037a3",
  "u10.webp": "6c06a91591f4769a051448f2d6f95ced9aea193517586364783eda1ec3f5eb0a",
  "u11.webp": "0517982a1b4ee2c3c5bed53843de50892400e82d0460f0dc4117638b44543548",
  "u12.webp": "a4b71be750a2fba7b5e547377bda3405b9df297c2154309af471e5b4d2c670ba",
  "u13.webp": "c60601274f0629274a9a7a62805815d652168bb76a646df59358d323dbf82956",
  "u14.webp": "5d916f4110f29af9a12cae761a6e6c714c86af8c755be1eebd666b5b46972673",
  "u15.webp": "cad60d1eca0f85247f7ad39e5f27dee66b8ec2f500f394eb73940bdc4e0b715d",
};

test("age groups are ordered from U7 through U17, followed by company tournament", () => {
  assert.deepEqual(AGE_GROUPS, [
    "U7", "U8", "U9", "U10", "U11", "U12", "U13", "U14", "U15", "U16", "U17", "Firmenturnier",
  ]);
  assert.equal(ageGroupImageSrc.U16, "/u15.webp");
  assert.equal(ageGroupImageSrc.U17, "/u15.webp");
});

test("the extensible image registry has stable unique IDs and the exact requested KSK set", () => {
  assert.equal(new Set(TOURNAMENT_IMAGES.map((image) => image.id)).size, TOURNAMENT_IMAGES.length);
  assert.equal(new Set(TOURNAMENT_IMAGES.map((image) => image.src)).size, TOURNAMENT_IMAGES.length);
  assert.deepEqual(tournamentImagesByCategory().map((group) => group.category), [
    "standard",
    "ksk",
    "sommercup",
    "nlz-cup",
    "juniorinnen-sommercup",
    "sponsor-cup",
  ]);
  assert.deepEqual(
    TOURNAMENT_IMAGES.filter((image) => image.category === "ksk").map((image) => image.ageGroup),
    ["U7", "U8", "U9", "U10", "U11", "U12", "U13", "U14", "U15", "U16", "U17"],
  );
  assert.deepEqual(
    TOURNAMENT_IMAGES.filter((image) => image.category === "sommercup").map((image) => image.ageGroup),
    ["U7", "U8", "U9", "U10", "U11", "U12", "U13", "U14", "U15"],
  );
  assert.deepEqual(
    TOURNAMENT_IMAGES.filter((image) => image.category === "nlz-cup").map((image) => image.id),
    ["nlz-cup-u13"],
  );
  assert.deepEqual(
    TOURNAMENT_IMAGES.filter((image) => image.category === "juniorinnen-sommercup").map(
      (image) => image.id,
    ),
    ["juniorinnen-sommercup-u11", "juniorinnen-sommercup-u13"],
  );
  assert.equal(TOURNAMENT_IMAGES.some((image) => image.src === "/ksk-u17.webp"), true);
  assert.equal(TOURNAMENT_IMAGES.some((image) => image.src === "/sommercup-u7.webp"), true);
  assert.equal(TOURNAMENT_IMAGES.some((image) => image.src === "/nlz-cup-u13.webp"), true);
  assert.equal(
    TOURNAMENT_IMAGES.some((image) => image.src === "/juniorinnen-sommercup-u11.webp"),
    true,
  );
});

test("an intentional or persisted image survives an age-group change", () => {
  assert.equal(resolveImageAfterAgeGroupChange({
    currentImage: "/ksk-u12.webp",
    nextAgeGroup: "U17",
    imageSelectionTouched: true,
  }), "/ksk-u12.webp");
  assert.equal(resolveImageAfterAgeGroupChange({
    currentImage: "/u10.webp",
    nextAgeGroup: "U16",
    imageSelectionTouched: false,
  }), "/u15.webp");
});

test("all original U7-U15 standard image bytes remain unchanged", async () => {
  for (const [name, expected] of Object.entries(ORIGINAL_STANDARD_SHA256)) {
    const bytes = await readFile(new URL(`../../public/${name}`, import.meta.url));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), expected, name);
  }
});

test("all eleven supplied KSK assets are optimized WebP files with valid headers", async () => {
  for (const age of [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]) {
    const bytes = await readFile(new URL(`../../public/ksk-u${age}.webp`, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF", `ksk-u${age}`);
    assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP", `ksk-u${age}`);
    assert.ok(bytes.length < 300_000, `ksk-u${age} should stay below 300 KB`);
  }
});

test("Release 7.0.2 KSK card landscapes map 1:1 from square identity without rewriting registry srcs", async () => {
  const ages = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
  assert.deepEqual(
    TOURNAMENT_IMAGES.filter((image) => image.category === "ksk").map((image) => image.src),
    ages.map((age) => `/ksk-u${age}.webp`),
  );
  assert.equal(Object.keys(KSK_CARD_IMAGE_BY_SQUARE_SRC).length, 11);
  for (const age of ages) {
    const square = `/ksk-u${age}.webp`;
    const card = `/ksk-u${age}-card.webp`;
    assert.equal(KSK_CARD_IMAGE_BY_SQUARE_SRC[square], card);
    assert.equal(resolveTournamentCardImageSrc(square), card);
    assert.equal(isKskCardLandscapeImageSrc(card), true);
    assert.equal(isKskCardLandscapeImageSrc(square), false);
    assert.equal(resolveTournamentCardImageSrc(`/u${Math.min(age, 15)}.webp`), `/u${Math.min(age, 15)}.webp`);

    const bytes = await readFile(new URL(`../../public/ksk-u${age}-card.webp`, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF", `ksk-u${age}-card`);
    assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP", `ksk-u${age}-card`);
    assert.ok(bytes.length < 300_000, `ksk-u${age}-card should stay below 300 KB`);

    const { width, height } = readWebpDimensions(bytes);
    assert.equal(width, 1448, `ksk-u${age}-card width`);
    assert.equal(height, 1086, `ksk-u${age}-card height`);
    assert.equal(Number((width / height).toFixed(3)), 1.333);
  }

  // U17 slot remains U17; artwork caption U16/U17 is intentional.
  assert.equal(
    TOURNAMENT_IMAGES.find((image) => image.id === "ksk-u17")?.ageGroup,
    "U17",
  );
  assert.equal(resolveTournamentCardImageSrc("/ksk-u17.webp"), "/ksk-u17-card.webp");
});

test("Release 7.0.2 tournament cards share one compact image aspect for standard + KSK", async () => {
  const source = await readFile(
    new URL("../../src/components/tournaments/TournamentCard.tsx", import.meta.url),
    "utf8",
  );
  const frame = await readFile(
    new URL("../../src/components/brand/TournamentImageFrame.tsx", import.meta.url),
    "utf8",
  );
  const hero = await readFile(
    new URL("../../src/components/tournaments/TournamentHero.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /TOURNAMENT_CARD_IMAGE_ASPECT_CLASS\s*=\s*"aspect-\[4\/3\]"/);
  assert.match(source, /aspectClassName=\{TOURNAMENT_CARD_IMAGE_ASPECT_CLASS\}/);
  assert.doesNotMatch(
    source,
    /aspectClassName=\{isKskImage \? "aspect-square" : "aspect-\[16\/9\]"\}/,
  );
  assert.match(source, /resolveTournamentCardImageSrc\(tournament\.image\)/);
  assert.match(source, /imageFit="cover"/);
  assert.match(source, /showCrest=\{!isBrandedSeries\}/);
  assert.match(source, /data-card-image-aspect="4\/3"/);
  assert.match(source, /data-card-image-fit="cover"/);
  assert.match(frame, /showCrest\s*=\s*true/);
  assert.match(frame, /data-tournament-crest=""/);
  // Detail hero uses the same public 4:3 landscape remap + cover fit as cards.
  assert.match(hero, /resolveTournamentCardImageSrc\(image\)/);
  assert.match(
    hero,
    /aspectClassName=\{isBrandedSeries \? "aspect-\[4\/3\]" : "aspect-\[16\/9\]"\}/,
  );
  assert.match(hero, /imageFit="cover"/);
  assert.match(hero, /showCrest=\{!isBrandedSeries\}/);
  assert.doesNotMatch(hero, /imageFit=\{isKskImage \? "contain" : "cover"\}/);
  assert.doesNotMatch(hero, /aspect-square/);
});

test("Release 7.0.4 Sommercup assets are optimized 4:3 WebP with stable IDs", async () => {
  const ages = [7, 8, 9, 10, 11, 12, 13, 14, 15];
  assert.deepEqual(
    TOURNAMENT_IMAGES.filter((image) => image.category === "sommercup").map((image) => image.id),
    ages.map((age) => `sommercup-u${age}`),
  );
  assert.deepEqual(
    TOURNAMENT_IMAGES.filter((image) => image.category === "sommercup").map((image) => image.src),
    ages.map((age) => `/sommercup-u${age}.webp`),
  );
  assert.equal(
    TOURNAMENT_IMAGES.find((image) => image.id === "sommercup-u8")?.label,
    "Sommerspieltag 2027 U8",
  );
  assert.equal(
    TOURNAMENT_IMAGES.find((image) => image.id === "sommercup-u9")?.label,
    "Sommerspieltag 2027 U9",
  );

  for (const age of ages) {
    const bytes = await readFile(new URL(`../../public/sommercup-u${age}.webp`, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF", `sommercup-u${age}`);
    assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP", `sommercup-u${age}`);
    assert.ok(bytes.length < 300_000, `sommercup-u${age} should stay below 300 KB`);
    const { width, height } = readWebpDimensions(bytes);
    assert.equal(width, 1448, `sommercup-u${age} width`);
    assert.equal(height, 1086, `sommercup-u${age} height`);
    assert.equal(Number((width / height).toFixed(3)), 1.333);
    assert.equal(resolveTournamentCardImageSrc(`/sommercup-u${age}.webp`), `/sommercup-u${age}.webp`);
  }

  // Existing standard + KSK identities remain untouched by Sommercup integration.
  assert.equal(resolveTournamentCardImageSrc("/u10.webp"), "/u10.webp");
  assert.equal(resolveTournamentCardImageSrc("/ksk-u10.webp"), "/ksk-u10-card.webp");
});

test("Release 7.0.4 NLZ-Cup assets are optimized 4:3 WebP with extensible category", async () => {
  const nlz = TOURNAMENT_IMAGES.filter((image) => image.category === "nlz-cup");
  assert.equal(nlz.length, 1);
  assert.equal(nlz[0].id, "nlz-cup-u13");
  assert.equal(nlz[0].src, "/nlz-cup-u13.webp");
  assert.equal(nlz[0].label, "U13 Quali-Turnier zum NLZ-Cup 2027");
  assert.equal(nlz[0].ageGroup, "U13");

  const bytes = await readFile(new URL("../../public/nlz-cup-u13.webp", import.meta.url));
  assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP");
  assert.ok(bytes.length < 300_000);
  const { width, height } = readWebpDimensions(bytes);
  assert.equal(width, 1448);
  assert.equal(height, 1086);
  assert.equal(Number((width / height).toFixed(3)), 1.333);
  assert.equal(resolveTournamentCardImageSrc("/nlz-cup-u13.webp"), "/nlz-cup-u13.webp");

  // NLZ selection must not rewrite standard/KSK/Sommercup identities.
  assert.equal(resolveTournamentCardImageSrc("/u13.webp"), "/u13.webp");
  assert.equal(resolveTournamentCardImageSrc("/ksk-u13.webp"), "/ksk-u13-card.webp");
  assert.equal(resolveTournamentCardImageSrc("/sommercup-u13.webp"), "/sommercup-u13.webp");
});

test("Release 7.0.5 Juniorinnen Sommercup assets are optimized 4:3 WebP with stable IDs", async () => {
  const juniorinnen = TOURNAMENT_IMAGES.filter(
    (image) => image.category === "juniorinnen-sommercup",
  );
  assert.equal(juniorinnen.length, 2);
  assert.deepEqual(
    juniorinnen.map((image) => image.id),
    ["juniorinnen-sommercup-u11", "juniorinnen-sommercup-u13"],
  );
  assert.deepEqual(
    juniorinnen.map((image) => image.src),
    ["/juniorinnen-sommercup-u11.webp", "/juniorinnen-sommercup-u13.webp"],
  );
  assert.equal(juniorinnen[0].label, "U11 Juniorinnen – Sommercup 2027");
  assert.equal(juniorinnen[1].label, "U13 Juniorinnen – Sommercup 2027");
  assert.equal(juniorinnen[0].ageGroup, "U11");
  assert.equal(juniorinnen[1].ageGroup, "U13");

  for (const image of juniorinnen) {
    const bytes = await readFile(new URL(`../../public${image.src}`, import.meta.url));
    assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF", image.id);
    assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP", image.id);
    assert.ok(bytes.length < 300_000, `${image.id} should stay below 300 KB`);
    const { width, height } = readWebpDimensions(bytes);
    assert.equal(width, 1448, `${image.id} width`);
    assert.equal(height, 1086, `${image.id} height`);
    assert.equal(Number((width / height).toFixed(3)), 1.333);
    assert.equal(resolveTournamentCardImageSrc(image.src), image.src);
  }

  // Juniorinnen must not rewrite other series identities or auto-assign.
  assert.equal(resolveTournamentCardImageSrc("/u11.webp"), "/u11.webp");
  assert.equal(resolveTournamentCardImageSrc("/ksk-u11.webp"), "/ksk-u11-card.webp");
  assert.equal(resolveTournamentCardImageSrc("/sommercup-u11.webp"), "/sommercup-u11.webp");
  assert.equal(resolveTournamentCardImageSrc("/nlz-cup-u13.webp"), "/nlz-cup-u13.webp");
  assert.equal(
    resolveImageAfterAgeGroupChange({
      currentImage: "/juniorinnen-sommercup-u11.webp",
      nextAgeGroup: "U13",
      imageSelectionTouched: true,
    }),
    "/juniorinnen-sommercup-u11.webp",
  );
});
