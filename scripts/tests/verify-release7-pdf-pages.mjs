import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";

const files = [
  { name: "schedule-with-sponsors", path: "e2e/pdfs/10-schedule-main-sponsor-partners.pdf", minimum: 1 },
  { name: "multipage-schedule", path: "e2e/pdfs/11-multipage-schedule.pdf", minimum: 2 },
  { name: "a4-poster", path: "e2e/pdfs/12-a4-qr-poster.pdf", exact: 1 },
  { name: "a3-poster", path: "e2e/pdfs/13-a3-qr-poster.pdf", exact: 1 },
  { name: "schedule-without-sponsors", path: "e2e/pdfs/13-schedule-without-sponsors.pdf", minimum: 1 },
];

const results = files.map((file) => {
  const info = execFileSync("pdfinfo", [file.path], { encoding: "utf8" });
  const match = info.match(/^Pages:\s+(\d+)$/m);
  assert.ok(match, `${file.name}: pdfinfo must report a page count`);
  const pages = Number(match[1]);
  if (file.exact != null) assert.equal(pages, file.exact, `${file.name}: exact page count`);
  if (file.minimum != null) assert.ok(pages >= file.minimum, `${file.name}: minimum page count`);
  return { ...file, pages, pass: true };
});

await writeFile(
  "e2e/metrics/17-pdf-page-counts.json",
  `${JSON.stringify({ status: "PASS", files: results }, null, 2)}\n`,
  "utf8",
);
console.log(JSON.stringify(results));
