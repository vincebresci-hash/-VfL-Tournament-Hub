import sharp from "sharp";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ASSETS =
  "C:/Users/vince/.cursor/projects/c-Users-vince-OneDrive-Desktop-VFL-Tournament-Hub-vfl-release-6-2-2-token-hotfix/assets";

const MAP = [
  {
    file: "Attinger_U9_Cup-54baa916-eced-4288-8cc5-de878bee835c.jpg",
    destBase: "attinger-cup-u9",
  },
  {
    file: "K_chen_Schuler_Cup_U7-25dffdaa-afac-47bf-a75d-3f8f54787a35.jpg",
    destBase: "kuechen-schuler-cup-u7",
  },
  {
    file: "Elektro-Service_Cup_U8-27a6eb5f-335f-4782-81f0-07770e3005eb.jpg",
    destBase: "elektro-service-schulz-cup-u8",
  },
];

mkdirSync(join(ROOT, "Release-7-1-1-Hotfix/artifacts/tournament-images/originals"), {
  recursive: true,
});

const report = [];
for (const { file, destBase } of MAP) {
  const src = join(ASSETS, file);
  const buf = readFileSync(src);
  const sha = createHash("sha256").update(buf).digest("hex");
  const meta = await sharp(buf).metadata();
  const ext =
    meta.format === "webp" ? ".webp" : meta.format === "png" ? ".png" : ".jpg";
  const origPath = join(
    ROOT,
    "Release-7-1-1-Hotfix/artifacts/tournament-images/originals",
    `${destBase}-original${ext}`,
  );
  copyFileSync(src, origPath);

  let out;
  let method;
  if (meta.format === "webp") {
    out = buf;
    method = "byte-identical-copy";
  } else {
    // Repository convention is WebP; keep pixels 1:1 via lossless encode (no resize).
    out = await sharp(buf).webp({ lossless: true, effort: 6 }).toBuffer();
    method = `lossless-webp-from-${meta.format}`;
  }

  const dest = join(ROOT, "public", `${destBase}.webp`);
  writeFileSync(dest, out);
  const outMeta = await sharp(out).metadata();
  const shaOut = createHash("sha256").update(out).digest("hex");
  report.push({
    file,
    destBase,
    shaOriginal: sha,
    shaPublic: shaOut,
    method,
    original: {
      w: meta.width,
      h: meta.height,
      format: meta.format,
      bytes: buf.length,
    },
    publicFile: {
      w: outMeta.width,
      h: outMeta.height,
      format: outMeta.format,
      bytes: out.length,
      ratio: Number((outMeta.width / outMeta.height).toFixed(4)),
    },
  });
  console.log(
    destBase,
    meta.format,
    `${meta.width}x${meta.height}`,
    "->",
    outMeta.format,
    `${outMeta.width}x${outMeta.height}`,
    method,
  );
}

writeFileSync(
  join(ROOT, "Release-7-1-1-Hotfix/artifacts/tournament-images/checksums.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);
