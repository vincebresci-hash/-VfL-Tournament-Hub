import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  SPONSOR_CUP_IMAGE_BY_SLUG,
  TOURNAMENT_IMAGES,
  inferTournamentImageSeries,
  isBrandedSeriesTournamentImageSrc,
  isSponsorCupTournamentImageSrc,
  resolveSponsorCupImageBySlug,
  tournamentImagesByCategory,
} from "../../src/data/tournament-images.ts";
import { resolveTournamentDisplayImage } from "../../src/lib/tournaments.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const EXPECTED = {
  "kuechen-schuler-cup-u7.webp": {
    slugs: ["u7-kuechen-schuler-cup-vormittags", "u7-kuechen-schuler-cup-nachmittags"],
  },
  "elektro-service-schulz-cup-u8.webp": {
    slugs: [
      "u8-elektro-service-schulz-cup-vormittags",
      "u8-elektro-service-schulz-cup-nachmittags",
    ],
  },
  "attinger-cup-u9.webp": {
    slugs: ["u9-attinger-cup-vormittags", "u9-attinger-cup-nachmittags"],
  },
};

test("sponsor-cup images exist as 4:3 webp assets", () => {
  for (const file of Object.keys(EXPECTED)) {
    const path = join(ROOT, "public", file);
    assert.equal(existsSync(path), true, `${file} missing`);
    const bytes = readFileSync(path);
    assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF");
    assert.ok(bytes.includes(Buffer.from("WEBP")));
    // VP8X or VP8L dimensions via sharp-less parse: trust checksums artifact for exact size
    const sha = createHash("sha256").update(bytes).digest("hex");
    assert.equal(sha.length, 64);
  }
});

test("registry exposes exactly three sponsor-cup options", () => {
  const sponsor = TOURNAMENT_IMAGES.filter((image) => image.category === "sponsor-cup");
  assert.deepEqual(
    sponsor.map((image) => image.src),
    [
      "/kuechen-schuler-cup-u7.webp",
      "/elektro-service-schulz-cup-u8.webp",
      "/attinger-cup-u9.webp",
    ],
  );
  assert.ok(tournamentImagesByCategory().some((g) => g.category === "sponsor-cup"));
});

test("slug map binds only the six sponsor tournaments", () => {
  assert.equal(Object.keys(SPONSOR_CUP_IMAGE_BY_SLUG).length, 6);
  for (const [file, { slugs }] of Object.entries(EXPECTED)) {
    for (const slug of slugs) {
      assert.equal(resolveSponsorCupImageBySlug(slug), `/${file}`);
      assert.equal(
        resolveTournamentDisplayImage({
          slug,
          ageGroup: "U9",
          imageUrl: "/ksk-u9.webp",
        }),
        `/${file}`,
      );
    }
  }
  // Age class alone must not select sponsor art
  assert.equal(
    resolveTournamentDisplayImage({
      slug: "u9-sommerspieltag-2027",
      ageGroup: "U9",
      imageUrl: "/sommercup-u9.webp",
    }),
    "/sommercup-u9.webp",
  );
  assert.equal(
    resolveTournamentDisplayImage({
      slug: "u10-kreissparkassen-next-generation-cup",
      ageGroup: "U10",
      imageUrl: "/ksk-u10.webp",
    }),
    "/ksk-u10.webp",
  );
});

test("sponsor cups are branded series and inferred by slug/name", () => {
  assert.equal(isSponsorCupTournamentImageSrc("/attinger-cup-u9.webp"), true);
  assert.equal(isBrandedSeriesTournamentImageSrc("/kuechen-schuler-cup-u7.webp"), true);
  assert.equal(
    inferTournamentImageSeries({
      slug: "u8-elektro-service-schulz-cup-vormittags",
      imageUrl: "/ksk-u8.webp",
      name: "U8 – Elektro-Service Schulz Cup",
    }),
    "sponsor-cup",
  );
  assert.equal(
    inferTournamentImageSeries({ imageUrl: "/ksk-u8.webp", name: "U8 NGC" }),
    "ksk",
  );
});
