import assert from "node:assert/strict";
import { readdir, readFile, writeFile } from "node:fs/promises";
import jsQR from "jsqr";
import { PNG } from "pngjs";

const metricsDirectory = new URL("../../e2e/metrics/", import.meta.url);
const rendersDirectory = new URL("../../e2e/qr-renders/", import.meta.url);
const metricFiles = await readdir(metricsDirectory);
const spectatorMetric = metricFiles.find((name) => name.startsWith("desktop-") && name.endsWith("-spectator-polling.json"))
  ?? metricFiles.find((name) => name.startsWith("desktop-") && name.endsWith("-realtime.json"));
assert.ok(spectatorMetric, "desktop spectator metrics are required");
const metrics = JSON.parse(await readFile(new URL(spectatorMetric, metricsDirectory), "utf8"));
const expected = new URL(metrics.liveUrl);
assert.equal(expected.origin, "http://localhost:3000", "QR acceptance must stay on the isolated app");
assert.match(expected.pathname, /^\/live\/[0-9a-f-]{36}$/i);

const renderFiles = (await readdir(rendersDirectory)).filter((name) => name.endsWith(".png")).sort();
assert.deepEqual(
  renderFiles,
  ["10-schedule.png", "12-a4-poster.png", "13-a3-poster.png", "13-schedule-without-sponsors.png"],
  "all four release PDF QR renders are required",
);

const results = [];
for (const name of renderFiles) {
  const png = PNG.sync.read(await readFile(new URL(name, rendersDirectory)));
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, {
    inversionAttempts: "dontInvert",
  });
  assert.ok(decoded, `${name}: QR must decode from the rendered PDF page`);
  assert.equal(decoded.data, expected.toString(), `${name}: QR must target the stable live URL`);
  results.push({ name, decodedUrl: decoded.data, expectedUrl: expected.toString(), pass: true });
  console.log(`${name}: ${decoded.data}`);
}

await writeFile(
  new URL("17-pdf-qr-decode.json", metricsDirectory),
  `${JSON.stringify({ status: "PASS", renders: results }, null, 2)}\n`,
  "utf8",
);
