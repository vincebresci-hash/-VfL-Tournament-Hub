import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import {
  buildTournamentQr,
  tournamentLivePath,
  tournamentLiveUrl,
} from "@/lib/qr/tournament-qr";

const TOURNAMENT_ID = "123e4567-e89b-42d3-a456-426614174000";

test("stable live path uses immutable tournament UUID", () => {
  assert.equal(tournamentLivePath(TOURNAMENT_ID), `/live/${TOURNAMENT_ID}`);
  assert.equal(
    tournamentLiveUrl(TOURNAMENT_ID),
    `http://localhost:3000/live/${TOURNAMENT_ID}`,
  );
});

test("generated PNG decodes to the exact stable live URL", async () => {
  const generated = await buildTournamentQr(TOURNAMENT_ID, 720);
  const png = PNG.sync.read(Buffer.from(generated.pngDataUrl.split(",")[1], "base64"));
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  assert.ok(decoded, "QR code must be decodable");
  assert.equal(decoded.data, generated.url);
  assert.equal(decoded.data, `http://localhost:3000/live/${TOURNAMENT_ID}`);
});

test("production and preview builds resolve QR links to the stable production origin", () => {
  const previousSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const previousVercel = process.env.VERCEL;
  const previousVercelUrl = process.env.VERCEL_URL;
  try {
    process.env.NEXT_PUBLIC_SITE_URL = "https://vf-l-tournament-hub.vercel.app/";
    process.env.VERCEL = "1";
    process.env.VERCEL_URL = "release-7-preview-abc.vercel.app";
    assert.equal(
      tournamentLiveUrl(TOURNAMENT_ID),
      `https://vf-l-tournament-hub.vercel.app/live/${TOURNAMENT_ID}`,
    );

    delete process.env.NEXT_PUBLIC_SITE_URL;
    assert.equal(
      tournamentLiveUrl(TOURNAMENT_ID),
      `https://vf-l-tournament-hub.vercel.app/live/${TOURNAMENT_ID}`,
      "a Vercel preview host must never become the persistent public QR target",
    );
  } finally {
    if (previousSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previousSiteUrl;
    if (previousVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previousVercel;
    if (previousVercelUrl === undefined) delete process.env.VERCEL_URL;
    else process.env.VERCEL_URL = previousVercelUrl;
  }
});

test("migration enforces live gate and one main sponsor", async () => {
  const sql = await readFile(
    new URL("../../supabase/migrations/20261202095247_release_7_0_smart_live_sponsors.sql", import.meta.url),
    "utf8",
  );
  assert.match(sql, /live_published_at timestamptz NULL/i);
  assert.match(sql, /WHERE role = 'main'/i);
  assert.match(sql, /set_tournament_sponsor_assignments/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION[\s\S]+FROM PUBLIC/i);
  assert.match(sql, /ALTER PUBLICATION supabase_realtime ADD TABLE public\.tournament_matches/i);
});

test("live transport is environment-neutral and pauses unnecessary work", async () => {
  const [refreshSource, liveViewSource, localConfig] = await Promise.all([
    readFile(new URL("../../src/components/live/LiveAutoRefresh.tsx", import.meta.url), "utf8"),
    readFile(new URL("../../src/components/live/LivePageView.tsx", import.meta.url), "utf8"),
    readFile(new URL("../../supabase/config.toml", import.meta.url), "utf8"),
  ]);
  assert.match(refreshSource, /postgres_changes/);
  assert.doesNotMatch(refreshSource, /GITHUB_ACTIONS|process\.env\.(?:CI|NODE_ENV)/);
  assert.match(refreshSource, /document\.visibilityState === "visible"/);
  assert.match(refreshSource, /displayConnection !== "fallback"/);
  assert.match(refreshSource, /!browserOnline/);
  assert.match(liveViewSource, /enabled=\{!tournamentDayFinished\}/);
  assert.match(localConfig, /\[realtime\][\s\S]*?enabled\s*=\s*true/);
});
