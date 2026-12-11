/**
 * Admin-fidelity U15 PDF: mirrors SchedulePdfDocument print CSS + real roster
 * shape (11 clubs, long names, 22 league, 8 KO, 4 partners) via Chromium print.
 */
import assert from "node:assert/strict";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { planPdfPagination } from "../../src/lib/schedule/pdf-layout.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1-Hotfix", "artifacts", "admin-fidelity");

const NAVY = "#0b2a5e";
const BLUE = "#0b4aa0";
const BLUE_ROW = "#eaf1fb";
const YELLOW = "#ffcc00";
const BORDER = "#c7d3e6";

const TEAMS = [
  "FV Löchgau",
  "SSV Reutlingen",
  "FC Esslingen",
  "SV Böblingen",
  "SG Sonnenhof Großaspach",
  "SGV Heilbronn-Freiberg",
  "VfL Kirchheim",
  "VfL Kirchheim II",
  "FC Nöttingen",
  "TSV Bernhausen",
  "TV Aldingen",
];

function printCss() {
  return `
    @page {
      size: A4 portrait;
      margin: 13mm 10mm 14mm;
      @bottom-right { content: "Seite " counter(page) " / " counter(pages); color: #66758d; font-size: 8px; }
      @bottom-left { content: "VfL Kirchheim/Teck"; color: #66758d; font-size: 8px; }
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'Segoe UI', Arial, sans-serif; color: #13223d; }
    .pdf-root th { background: ${BLUE}; color: white; text-align: left; padding: 3px 5px; font-size: 8px; }
    .pdf-root td { padding: 2.4px 5px; font-size: 8.4px; line-height: 1.18; border-bottom: 1px solid ${BORDER}; }
    .pdf-root thead { display: table-header-group; }
    .pdf-root tr, .pdf-root h2, .pdf-root h3 { break-inside: avoid; }
    .pdf-root h2 { break-after: avoid; page-break-after: avoid; margin: 0 0 4px; color: ${NAVY}; font-size: 12px; border-left: 4px solid ${YELLOW}; padding-left: 8px; }
    .pdf-secondary-at-knockout .pdf-knockout-section { break-before: page; page-break-before: always; }
    .pdf-force-knockout-page.pdf-secondary-at-knockout .pdf-knockout-section { break-before: page; page-break-before: always; }
    .pdf-secondary-at-standings .pdf-standings-section { break-before: page; page-break-before: always; }
    .pdf-secondary-at-standings .pdf-knockout-section { break-before: avoid; page-break-before: avoid; }
    .pdf-keep-standings .pdf-standings-table { break-inside: avoid; page-break-inside: avoid; }
    .pdf-related-block, .pdf-qualification-hint { break-inside: avoid; page-break-inside: avoid; }
    .pdf-qualification-hint { break-before: avoid; page-break-before: avoid; font-size: 9.5px; color: #5a6a85; margin: 6px 0 0; }
    .pdf-partners-block { break-before: avoid; page-break-before: avoid; margin-top: 10px; border-top: 1px solid ${BORDER}; padding-top: 8px; }
    .pdf-partners-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; width: 100%; }
    .pdf-partner-logo { width: 100%; height: 58px; border: 1px solid ${BORDER}; display:flex; align-items:center; justify-content:center; font-size: 9px; font-weight: 700; color: ${NAVY}; }
    .pdf-density-compact .pdf-content-section { margin-top: 5px; }
    .pdf-pack-primary-page .pdf-document-header { gap: 7px; padding-bottom: 4px; }
    .pdf-pack-primary-page .pdf-club-logo { width: 54px; height: 54px; }
    .pdf-pack-primary-page .pdf-main-sponsor { width: 220px; }
    .pdf-pack-primary-page .pdf-main-sponsor .logo { height: 78px; }
    .pdf-pack-primary-page .pdf-content-section { margin-top: 4px; }
    .pdf-pack-primary-page th { padding-top: 2px; padding-bottom: 2px; font-size: 7.6px; }
    .pdf-pack-primary-page td { padding-top: 1px; padding-bottom: 1px; font-size: 7.7px; line-height: 1.05; }
    .pdf-pack-primary-page .pdf-result-box { width: 18px !important; height: 13px !important; }
    .pdf-pack-primary-page:not(.pdf-secondary-at-standings) .pdf-standings-section { margin-top: 4px; break-before: avoid; page-break-before: avoid; }
    .pdf-pack-primary-page .pdf-schedule-section { break-after: avoid; page-break-after: avoid; }
    .pdf-pack-secondary-page .pdf-standings-section { margin-top: 4px; }
    .pdf-pack-secondary-page .pdf-standings-table th { padding: 0 2px; font-size: 6.8px; }
    .pdf-pack-secondary-page .pdf-standings-table td { padding: 0 2px; font-size: 7.2px; line-height: 1.02; }
    .pdf-pack-secondary-page .pdf-knockout-schedule th { padding: 0 2px; font-size: 6.8px; }
    .pdf-pack-secondary-page .pdf-knockout-schedule td { padding: 0 2px; font-size: 7.2px; line-height: 1.02; }
    .pdf-pack-secondary-page .pdf-result-box { width: 14px !important; height: 10px !important; }
    .pdf-pack-secondary-page .pdf-partner-logo { height: 40px; }
    .pdf-document-header { display: flex; align-items: center; gap: 9px; border-bottom: 3px solid ${YELLOW}; padding-bottom: 6px; }
    .pdf-club-logo { width: 62px; height: 62px; background: ${BLUE_ROW}; border: 1px solid ${BORDER}; display:flex; align-items:center; justify-content:center; font-weight: 800; color: ${NAVY}; }
    .pdf-main-sponsor { width: 245px; text-align: center; flex: none; }
    .pdf-main-sponsor .logo { height: 94px; border: 1px dashed ${BORDER}; display:flex; align-items:center; justify-content:center; font-weight: 700; color: ${NAVY}; }
    .pdf-live-qr { width: 64px; height: 64px; border: 2px solid ${NAVY}; display:flex; align-items:center; justify-content:center; font-size: 9px; font-weight: 800; }
    table { width: 100%; border-collapse: collapse; }
    .pdf-bracket { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 8px; }
    .pdf-bracket-match { border: 1px solid ${BORDER}; border-left: 4px solid ${YELLOW}; padding: 4px 6px; break-inside: avoid; font-size: 9px; }
  `;
}

async function pageTextsFromPdf(browser, pdfPath) {
  const page = await browser.newPage();
  const pdfData = await readFile(pdfPath);
  const b64 = pdfData.toString("base64");
  await page.setContent(`<!doctype html><html><body style="margin:0">
    <script type="module">
      import * as pdfjs from 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.min.mjs';
      pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.worker.min.mjs';
      const data = Uint8Array.from(atob('${b64}'), c => c.charCodeAt(0));
      const doc = await pdfjs.getDocument({ data }).promise;
      window.__PAGE_COUNT__ = doc.numPages;
      window.__PAGE_TEXT__ = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const p = await doc.getPage(i);
        const text = await p.getTextContent();
        window.__PAGE_TEXT__.push(text.items.map(it => it.str).join(' ').replace(/\\s+/g, ' ').trim());
      }
      window.__DONE__ = true;
    </script></body></html>`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__DONE__ === true, null, { timeout: 120_000 });
  const pages = await page.evaluate(() => window.__PAGE_COUNT__);
  const texts = await page.evaluate(() => window.__PAGE_TEXT__);
  await page.close();
  return { pages, texts };
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const plan = planPdfPagination({
    layout: "cl-single",
    participantCount: 11,
    leagueMatchCount: 22,
    knockoutMatchCount: 8,
    fieldCount: 1,
    hasStandings: true,
  });
  assert.equal(plan.packPrimaryPage, true);
  assert.equal(plan.secondaryPageStartsAt, "standings");
  assert.equal(plan.packSecondaryPage, true);
  assert.equal(plan.expectedMaxPages, 2);

  const league = Array.from({ length: 22 }, (_, i) => {
    const home = TEAMS[i % TEAMS.length];
    const away = TEAMS[(i + 3) % TEAMS.length];
    const hour = 9 + Math.floor(i / 6);
    const min = String((i * 10) % 60).padStart(2, "0");
    return { nr: i + 1, time: `${String(hour).padStart(2, "0")}:${min}`, home, away };
  });

  const classes = [
    "pdf-root",
    "pdf-layout-cl-single",
    plan.densityClass,
    "pdf-force-knockout-page",
    "pdf-secondary-at-standings",
    "pdf-keep-standings",
    "pdf-pack-primary-page",
    "pdf-pack-secondary-page",
  ].join(" ");

  const hint =
    "Noch keine Spiele absolviert – die Qualifikationsplätze stehen erst nach Abschluss der Ligaphase fest.";

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${printCss()}</style></head>
  <body><div class="${classes}">
    <div class="pdf-document-header">
      <div class="pdf-club-logo">VfL</div>
      <div style="flex:1">
        <h1 style="margin:0;color:${NAVY};font-size:16px;font-weight:800">U15 – Kreissparkassen Next Generation Cup</h1>
        <p style="margin:3px 0 0;font-size:11px;color:#44546f">06.12.2026 · ab 09:00 Uhr · Sportanlage Kirchheim</p>
        <p style="margin:2px 0 0;color:${BLUE};font-size:11px;font-weight:600">Champions League · 11 Teams · 1 Feld · Top 8</p>
      </div>
      <div class="pdf-main-sponsor"><p style="margin:0 0 3px;color:#66758d;font-size:7px;font-weight:700;text-transform:uppercase">Präsentiert von</p><div class="logo">Kreissparkasse</div></div>
      <div class="pdf-live-qr">QR<br/>LIVE</div>
    </div>
    <section class="pdf-content-section" style="margin-top:11px">
      <h2>Teilnehmer (11)</h2>
      <ol style="column-count:2;font-size:8px;line-height:1.08;margin:0;padding-left:18px">
        ${TEAMS.map((t) => `<li>${t}</li>`).join("")}
      </ol>
    </section>
    <section class="pdf-content-section pdf-schedule-section" style="margin-top:13px">
      <h2>Ligaphase – Spielplan</h2>
      <table><thead><tr><th>Nr.</th><th>Anstoß</th><th>Feld</th><th>Team 1</th><th>Team 2</th><th>Ergebnis</th></tr></thead>
      <tbody>
        ${league
          .map(
            (m, i) =>
              `<tr style="background:${i % 2 ? BLUE_ROW : "white"}"><td>${m.nr}</td><td>${m.time}</td><td>Feld 1</td><td><strong>${m.home}</strong></td><td><strong>${m.away}</strong></td><td><span class="pdf-result-box" style="display:inline-block;width:26px;height:18px;border:1.75px solid ${BLUE};border-radius:2px"></span> <b>:</b> <span class="pdf-result-box" style="display:inline-block;width:26px;height:18px;border:1.75px solid ${BLUE};border-radius:2px"></span></td></tr>`,
          )
          .join("")}
      </tbody></table>
    </section>
    <section class="pdf-standings-section pdf-content-section" style="margin-top:16px">
      <h2>Gesamttabelle (Ligaphase)</h2>
      <div class="pdf-standings-table" style="margin-top:10px">
        <table style="border:1px solid ${BORDER}"><thead><tr><th>Pl.</th><th>Mannschaft</th><th>Sp</th><th>S</th><th>U</th><th>N</th><th>Tore</th><th>Diff</th><th>Pkt</th></tr></thead>
        <tbody>
          ${TEAMS.map(
            (name, index) =>
              `<tr style="background:${index < 8 ? "#fff6cc" : index % 2 ? BLUE_ROW : "white"}"><td><strong>${index + 1}</strong></td><td><strong>${name}</strong></td><td>0</td><td>0</td><td>0</td><td>0</td><td>0:0</td><td>0</td><td><strong>0</strong></td></tr>`,
          ).join("")}
        </tbody></table>
      </div>
    </section>
    <section class="pdf-knockout-section" style="margin-top:16px">
      <div class="pdf-related-block"><p class="pdf-qualification-hint">${hint}</p></div>
      <div class="pdf-knockout-schedule"><h2>Endrunden-Spielplan</h2>
        <table><thead><tr><th>Nr.</th><th>Anstoß</th><th>Feld</th><th>Runde</th><th>Team 1</th><th>Team 2</th><th>Ergebnis</th></tr></thead>
        <tbody>
          ${["Viertelfinale", "Viertelfinale", "Viertelfinale", "Viertelfinale", "Halbfinale", "Halbfinale", "Finale", "Spiel um Platz 3"]
            .map(
              (round, i) =>
                `<tr style="background:${i % 2 ? BLUE_ROW : "white"}"><td>${23 + i}</td><td>Termin offen</td><td>Feld 1</td><td>${round}</td><td><strong>Platz ${i + 1}</strong></td><td><strong>Platz ${8 - (i % 4)}</strong></td><td>—</td></tr>`,
            )
            .join("")}
        </tbody></table>
      </div>
      <div class="pdf-bracket-block"><h2>K.-o.-Runde (Endrunde)</h2>
        <div class="pdf-bracket">${Array.from({ length: 8 }, (_, i) => `<article class="pdf-bracket-match"><div style="font-size:8px;color:#66758d">Runde ${i + 1}</div><div style="font-weight:600">Team A${i}</div><div style="font-weight:600">Team B${i}</div></article>`).join("")}</div>
      </div>
      <div class="pdf-partners-block">
        <p style="margin:0 0 6px;color:#66758d;font-size:7px;font-weight:700;text-transform:uppercase">Partner</p>
        <div class="pdf-partners-row">
          <div class="pdf-partner-logo">Soccer-Teck</div>
          <div class="pdf-partner-logo">BeRa</div>
          <div class="pdf-partner-logo">JAKO</div>
          <div class="pdf-partner-logo">Intersport Räpple</div>
        </div>
      </div>
    </section>
  </div></body></html>`;

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: "load" });
  const pdfPath = join(OUT, "u15-admin-fidelity.pdf");
  const buffer = await page.pdf({ printBackground: true, preferCSSPageSize: true });
  await writeFile(pdfPath, buffer);
  await page.close();

  const { pages, texts } = await pageTextsFromPdf(browser, pdfPath);
  await writeFile(
    join(OUT, "u15-admin-fidelity-summary.json"),
    `${JSON.stringify({ pages, packPrimaryPage: plan.packPrimaryPage, texts }, null, 2)}\n`,
  );

  // Render pages for visual review
  for (let i = 1; i <= pages; i++) {
    const shot = await browser.newPage();
    const b64 = buffer.toString("base64");
    await shot.setContent(`<!doctype html><html><body style="margin:0;background:#fff">
      <canvas id="c"></canvas>
      <script type="module">
        import * as pdfjs from 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.min.mjs';
        pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.worker.min.mjs';
        const data = Uint8Array.from(atob('${b64}'), c => c.charCodeAt(0));
        const doc = await pdfjs.getDocument({ data }).promise;
        const p = await doc.getPage(${i});
        const viewport = p.getViewport({ scale: 1.6 });
        const canvas = document.getElementById('c');
        canvas.width = viewport.width; canvas.height = viewport.height;
        await p.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        window.__READY__ = true;
      </script></body></html>`, { waitUntil: "networkidle" });
    await shot.waitForFunction(() => window.__READY__ === true, null, { timeout: 60_000 });
    await shot.locator("#c").screenshot({ path: join(OUT, `u15-admin-fidelity-p${i}.png`) });
    await shot.close();
  }

  await browser.close();

  assert.equal(pages, 2, `U15 admin-fidelity must be 2 pages, got ${pages}`);
  assert.ok(
    (texts[0] ?? "").includes("Ligaphase") || (texts[0] ?? "").includes("Anstoß"),
    "page 1 league schedule",
  );
  assert.ok(
    !(texts[0] ?? "").includes("Gesamttabelle"),
    "page 1 must not start Gesamttabelle (secondary@standings)",
  );
  assert.ok(
    (texts[1] ?? "").includes("Gesamttabelle") || (texts[1] ?? "").includes("Pkt"),
    "page 2 standings",
  );
  assert.ok(
    (texts[1] ?? "").includes("Endrunden") || (texts[1] ?? "").includes("Viertelfinale"),
    "page 2 knockout",
  );
  assert.ok((texts[1] ?? "").includes("Partner") || (texts[1] ?? "").includes("Soccer-Teck"), "page 2 partners");
  console.log(`PASS admin-fidelity U15: ${pages} pages → ${pdfPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
