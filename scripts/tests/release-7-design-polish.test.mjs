import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  resolveImageAfterAgeGroupChange,
  TOURNAMENT_IMAGES,
  tournamentImagesByCategory,
} from "@/data/tournament-images";
import { ageGroupImageSrc } from "@/data/tournaments";
import { AGE_GROUPS } from "@/types/tournament";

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
  assert.deepEqual(tournamentImagesByCategory().map((group) => group.category), ["standard", "ksk"]);
  assert.deepEqual(
    TOURNAMENT_IMAGES.filter((image) => image.category === "ksk").map((image) => image.ageGroup),
    ["U7", "U8", "U9", "U10", "U11", "U12", "U13", "U14", "U15", "U16", "U17"],
  );
  assert.equal(TOURNAMENT_IMAGES.some((image) => image.src === "/ksk-u17.webp"), true);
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

test("Release 7.0.2 tournament cards share one compact image aspect for standard + KSK", async () => {
  const source = await readFile(
    new URL("../../src/components/tournaments/TournamentCard.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /TOURNAMENT_CARD_IMAGE_ASPECT_CLASS\s*=\s*"aspect-\[4\/3\]"/);
  assert.match(source, /aspectClassName=\{TOURNAMENT_CARD_IMAGE_ASPECT_CLASS\}/);
  assert.doesNotMatch(
    source,
    /aspectClassName=\{isKskImage \? "aspect-square" : "aspect-\[16\/9\]"\}/,
  );
  assert.match(source, /imageFit=\{isKskImage \? "contain" : "cover"\}/);
  assert.match(source, /data-card-image-aspect="4\/3"/);
});
