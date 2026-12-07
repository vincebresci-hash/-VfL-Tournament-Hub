import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1", "artifacts", "owner-exports");
const FILES = [
  "owner-u13-admin-export-5pages-FAIL.pdf",
  "owner-u8-admin-export.pdf",
  "owner-u15-admin-export.pdf",
];

const chromeCandidates = [
  process.env.PLAYWRIGHT_CHROME_PATH,
  `${process.env.LOCALAPPDATA}\\ms-playwright\\chromium-1228\\chrome-win64\\chrome.exe`,
  `${process.env.LOCALAPPDATA}\\ms-playwright\\chromium-1161\\chrome-win\\chrome.exe`,
].filter(Boolean);
const { existsSync } = await import("node:fs");
const executablePath = chromeCandidates.find((path) => existsSync(path));
const browser = await chromium.launch(executablePath ? { executablePath } : {});
await mkdir(OUT, { recursive: true });

for (const name of FILES) {
  const pdfPath = join(OUT, name);
  const page = await browser.newPage();
  const b64 = (await readFile(pdfPath)).toString("base64");
  await page.setContent(
    `<!doctype html><html><body style="margin:0">
    <script type="module">
      import * as pdfjs from 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.min.mjs';
      pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.worker.min.mjs';
      const data = Uint8Array.from(atob('${b64}'), c => c.charCodeAt(0));
      const doc = await pdfjs.getDocument({ data }).promise;
      window.__COUNT__ = doc.numPages;
      window.__TEXTS__ = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const p = await doc.getPage(i);
        const text = await p.getTextContent();
        window.__TEXTS__.push(text.items.map((it) => it.str).join(' ').replace(/\\s+/g, ' ').trim());
        const vp = p.getViewport({ scale: 1.2 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width; canvas.height = vp.height;
        await p.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        window.__PNGS__ = window.__PNGS__ || [];
        window.__PNGS__.push(canvas.toDataURL('image/png'));
      }
      window.__DONE__ = true;
    </script></body></html>`,
    { waitUntil: "networkidle" },
  );
  await page.waitForFunction(() => window.__DONE__ === true, null, { timeout: 180_000 });
  const count = await page.evaluate(() => window.__COUNT__);
  const texts = await page.evaluate(() => window.__TEXTS__);
  const pngs = await page.evaluate(() => window.__PNGS__);
  console.log(`\n=== ${name}: ${count} pages ===`);
  texts.forEach((t, i) => {
    console.log(`--- p${i + 1} head ---`);
    console.log(t.slice(0, 280));
    console.log(`--- p${i + 1} markers ---`);
    console.log(
      JSON.stringify({
        gesamttabelle: t.includes("Gesamttabelle"),
        endrunden: t.includes("Endrunden"),
        ko: t.includes("K.-o.") || t.includes("Achtelfinale") || t.includes("Halbfinale"),
        partner: /Partner|Soccer|JAKO|BeRa|Intersport/i.test(t),
        finale: t.includes("Finale"),
        platz3: t.includes("Platz 3"),
        t1725: t.includes("17:25"),
        t1730: t.includes("17:30"),
        t1735: t.includes("17:35"),
        court: (t.match(/Court|Kreissparkasse|Feld/g) || []).slice(0, 8),
      }),
    );
  });
  for (let i = 0; i < pngs.length; i++) {
    const buf = Buffer.from(pngs[i].split(",")[1], "base64");
    await writeFile(join(OUT, `${name.replace(/\.pdf$/, "")}-p${i + 1}.png`), buf);
  }
  await writeFile(
    join(OUT, `${name.replace(/\.pdf$/, "")}-summary.json`),
    JSON.stringify({ pages: count, texts }, null, 2),
  );
  await page.close();
}

await browser.close();
