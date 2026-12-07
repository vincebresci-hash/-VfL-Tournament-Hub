/**
 * Admin-fidelity U9 Attinger Cup (vormittags): real topology from prod read
 * (competition_format=null, 2 groups, 20 group + 4 KO, 1 field). Layout must
 * resolve via null+groupCount (never age). Mirrors SchedulePdfDocument print CSS.
 */
import assert from "node:assert/strict";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import {
  planPdfPagination,
  resolvePdfLayout,
} from "../../src/lib/schedule/pdf-layout.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "Release-7-1-1-Hotfix", "artifacts", "admin-fidelity");

const NAVY = "#0b2a5e";
const BLUE = "#0b4aa0";
const BLUE_ROW = "#eaf1fb";
const YELLOW = "#ffcc00";
const BORDER = "#c7d3e6";

// Public roster (u9-attinger-cup-vormittags); group split mirrors 5+5 topology.
const GROUP_A = [
  "FV Faurndau",
  "SSV Zuffenhausen F1",
  "Sv Böblingen U8b 1",
  "Sv Böblingen U8b 2",
  "TSG Balingen",
];
const GROUP_B = [
  "TSV Jesingen",
  "TSV Plattenhardt",
  "TV Tischardt",
  "VfL Kirchheim",
  "VFL Pfullingen U9/2",
];
const TEAMS = [...GROUP_A, ...GROUP_B];
const TOURNAMENT_ID = "5ab1c30f-b7e8-4087-bd64-0b1ba6917960";
const STORED_FORMAT = null; // verified via public REST — not groups-knockout

function printCss() {
  return `
    @page {
      size: A4 landscape;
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
    .pdf-small-tournament:not(.pdf-secondary-at-standings) .pdf-knockout-section { break-before: page; page-break-before: always; }
    .pdf-secondary-at-knockout .pdf-knockout-section { break-before: page; page-break-before: always; }
    .pdf-secondary-at-standings .pdf-standings-section { break-before: page; page-break-before: always; }
    .pdf-secondary-at-standings .pdf-knockout-section { break-before: avoid; page-break-before: avoid; }
    .pdf-keep-standings .pdf-standings-table { break-inside: avoid; page-break-inside: avoid; }
    .pdf-standings-unit { break-inside: avoid; page-break-inside: avoid; }
    .pdf-standings-unit h3 { break-after: avoid; page-break-after: avoid; margin: 0 0 4px; font-size: 11px; color: ${NAVY}; }
    .pdf-standings-multi-column .pdf-standings-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 16px; align-items: start; }
    .pdf-pack-secondary-page .pdf-standings-section { margin-top: 4px; }
    .pdf-pack-secondary-page .pdf-standings-unit h3 { font-size: 10px; margin: 0 0 2px; }
    .pdf-pack-secondary-page .pdf-standings-grid { gap: 6px 12px; }
    .pdf-pack-secondary-page .pdf-standings-table th { padding: 1px 3px; font-size: 7px; }
    .pdf-pack-secondary-page .pdf-standings-table td { padding: 1px 3px; font-size: 7.4px; line-height: 1.05; }
    .pdf-pack-secondary-page .pdf-knockout-section { margin-top: 6px; }
    .pdf-pack-secondary-page .pdf-knockout-section h2 { margin-bottom: 2px; font-size: 10px; }
    .pdf-pack-secondary-page .pdf-knockout-schedule th { padding: 1px 3px; font-size: 7px; }
    .pdf-pack-secondary-page .pdf-knockout-schedule td { padding: 1px 3px; font-size: 7.4px; line-height: 1.05; }
    .pdf-pack-secondary-page .pdf-result-box { width: 16px !important; height: 11px !important; }
    .pdf-pack-secondary-page .pdf-bracket { gap: 8px; margin-top: 4px; }
    .pdf-pack-secondary-page .pdf-bracket-match { padding: 2px 4px; font-size: 8px; }
    .pdf-pack-secondary-page .pdf-partners-block { margin-top: 6px; padding-top: 4px; }
    .pdf-pack-secondary-page .pdf-partner-logo { height: 42px; }
    .pdf-partners-block { break-before: avoid; page-break-before: avoid; margin-top: 10px; border-top: 1px solid ${BORDER}; padding-top: 8px; }
    .pdf-partners-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; width: 100%; }
    .pdf-partner-logo { width: 100%; height: 58px; border: 1px solid ${BORDER}; display:flex; align-items:center; justify-content:center; font-size: 9px; font-weight: 700; color: ${NAVY}; }
    .pdf-density-compact .pdf-content-section { margin-top: 5px; }
    .pdf-density-compact td { padding-top: 1.6px; padding-bottom: 1.6px; }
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

function standingsTable(title, rows) {
  return `<div class="pdf-standings-unit pdf-standings-table">
    <h3>${title}</h3>
    <table style="border:1px solid ${BORDER}"><thead><tr><th>Pl.</th><th>Mannschaft</th><th>Sp</th><th>S</th><th>U</th><th>N</th><th>Tore</th><th>Diff</th><th>Pkt</th></tr></thead>
    <tbody>
      ${rows
        .map(
          (name, index) =>
            `<tr style="background:${index % 2 ? "#fff6cc" : "white"}"><td><strong>${index + 1}</strong></td><td><strong>${name}</strong></td><td>0</td><td>0</td><td>0</td><td>0</td><td>0:0</td><td>0</td><td><strong>0</strong></td></tr>`,
        )
        .join("")}
    </tbody></table>
  </div>`;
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
  const layout = resolvePdfLayout({
    competitionFormat: STORED_FORMAT,
    groupCount: 2,
    fieldCount: 1,
    ageGroup: "U9",
    playFormat: "5 gegen 5",
  });
  assert.equal(layout, "groups", "U9 null format + 2 groups must map to groups layout");
  const plan = planPdfPagination({
    layout,
    participantCount: 10,
    leagueMatchCount: 20,
    knockoutMatchCount: 4,
    fieldCount: 1,
    hasStandings: true,
  });
  assert.equal(plan.packPrimaryPage, false);
  assert.equal(plan.packSecondaryPage, true);
  assert.equal(plan.secondaryPageStartsAt, "standings");
  assert.equal(plan.expectedMaxPages, 2);

  const league = Array.from({ length: 20 }, (_, i) => {
    const home = TEAMS[i % TEAMS.length];
    const away = TEAMS[(i + 3) % TEAMS.length];
    const hour = 9 + Math.floor(i / 5);
    const min = String((i * 12) % 60).padStart(2, "0");
    return { nr: i + 1, time: `${String(hour).padStart(2, "0")}:${min}`, home, away };
  });

  const classes = [
    "pdf-root",
    "pdf-layout-groups",
    plan.densityClass,
    "pdf-small-tournament",
    "pdf-force-knockout-page",
    "pdf-secondary-at-standings",
    "pdf-keep-standings",
    "pdf-standings-multi-column",
    "pdf-pack-secondary-page",
  ].join(" ");

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${printCss()}</style></head>
  <body><div class="${classes}" data-pdf-secondary-at="standings">
    <div class="pdf-document-header">
      <div class="pdf-club-logo">VfL</div>
      <div style="flex:1">
        <h1 style="margin:0;color:${NAVY};font-size:16px;font-weight:800">U9 – Attinger Cup (vormittags)</h1>
        <p style="margin:3px 0 0;font-size:11px;color:#44546f">27.12.2026 · ab 09:00 Uhr · Sporthalle Lug</p>
        <p style="margin:2px 0 0;color:${BLUE};font-size:11px;font-weight:600">Gruppenphase + K.-o. · 10 Teams · 2 Gruppen · Feld 1 · format=null</p>
      </div>
      <div class="pdf-main-sponsor"><p style="margin:0 0 3px;color:#66758d;font-size:7px;font-weight:700;text-transform:uppercase">Präsentiert von</p><div class="logo">Attinger</div></div>
      <div class="pdf-live-qr">QR<br/>LIVE</div>
    </div>
    <section class="pdf-content-section" style="margin-top:11px">
      <h2>Teilnehmer (10)</h2>
      <ol style="column-count:2;font-size:8px;line-height:1.08;margin:0;padding-left:18px">
        ${TEAMS.map((t) => `<li>${t}</li>`).join("")}
      </ol>
    </section>
    <section class="pdf-content-section pdf-schedule-section" style="margin-top:13px">
      <h2>Spielplan</h2>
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
      <h2>Tabellen</h2>
      <div class="pdf-standings-grid">${standingsTable("Gruppe A", GROUP_A)}${standingsTable("Gruppe B", GROUP_B)}</div>
    </section>
    <section class="pdf-knockout-section" style="margin-top:16px">
      <div class="pdf-knockout-schedule"><h2>Endrunden-Spielplan</h2>
        <table><thead><tr><th>Nr.</th><th>Anstoß</th><th>Feld</th><th>Runde</th><th>Team 1</th><th>Team 2</th><th>Ergebnis</th></tr></thead>
        <tbody>
          ${[
            ["Halbfinale", "Sieger A1/A2", "Sieger B1/B2"],
            ["Halbfinale", "Sieger A3/B3", "Sieger A4/B4"],
            ["Finale", "Sieger HF1", "Sieger HF2"],
            ["Spiel um Platz 3", "Verlierer HF1", "Verlierer HF2"],
          ]
            .map(
              ([round, home, away], i) =>
                `<tr style="background:${i % 2 ? BLUE_ROW : "white"}"><td>${21 + i}</td><td>Termin offen</td><td>Feld 1</td><td>${round}</td><td><strong>${home}</strong></td><td><strong>${away}</strong></td><td><span class="pdf-result-box" style="display:inline-block;width:26px;height:18px;border:1.75px solid ${BLUE}"></span> : <span class="pdf-result-box" style="display:inline-block;width:26px;height:18px;border:1.75px solid ${BLUE}"></span></td></tr>`,
            )
            .join("")}
        </tbody></table>
      </div>
      <div class="pdf-bracket-block"><h2>K.-o.-Runde (Endrunde)</h2>
        <div class="pdf-bracket">
          <article class="pdf-bracket-match"><div style="font-size:8px;color:#66758d">Halbfinale</div><div style="font-weight:600">Sieger A1/A2</div><div style="font-weight:600">Sieger B1/B2</div></article>
          <article class="pdf-bracket-match"><div style="font-size:8px;color:#66758d">Halbfinale</div><div style="font-weight:600">Sieger A3/B3</div><div style="font-weight:600">Sieger A4/B4</div></article>
          <article class="pdf-bracket-match"><div style="font-size:8px;color:#66758d">Finale</div><div style="font-weight:600">Sieger HF1</div><div style="font-weight:600">Sieger HF2</div></article>
          <article class="pdf-bracket-match"><div style="font-size:8px;color:#66758d">Spiel um Platz 3</div><div style="font-weight:600">Verlierer HF1</div><div style="font-weight:600">Verlierer HF2</div></article>
        </div>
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
  const pdfPath = join(OUT, "u9-admin-fidelity.pdf");
  const buffer = await page.pdf({ printBackground: true, preferCSSPageSize: true });
  await writeFile(pdfPath, buffer);
  await page.close();

  const { pages, texts } = await pageTextsFromPdf(browser, pdfPath);
  await writeFile(
    join(OUT, "u9-admin-fidelity-summary.json"),
    `${JSON.stringify(
      {
        tournamentId: TOURNAMENT_ID,
        storedFormat: STORED_FORMAT,
        layout,
        pages,
        packSecondaryPage: plan.packSecondaryPage,
        secondaryPageStartsAt: plan.secondaryPageStartsAt,
        texts,
      },
      null,
      2,
    )}\n`,
  );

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
    await shot.locator("#c").screenshot({ path: join(OUT, `u9-admin-fidelity-p${i}.png`) });
    await shot.close();
  }

  await browser.close();

  assert.equal(pages, 2, `U9 admin-fidelity must be 2 pages, got ${pages}`);
  assert.ok((texts[0] ?? "").includes("Spielplan") || (texts[0] ?? "").includes("Teilnehmer"), "page 1 schedule");
  assert.ok(!(texts[0] ?? "").includes("Endrunden"), "page 1 must not include Endrunde");
  assert.ok(
    ((texts[1] ?? "").includes("Gruppe A") || (texts[1] ?? "").includes("Tabellen")) &&
      ((texts[1] ?? "").includes("Endrunden") || (texts[1] ?? "").includes("Halbfinale")),
    "page 2 standings + knockout",
  );
  assert.ok((texts[1] ?? "").includes("Partner") || (texts[1] ?? "").includes("Soccer-Teck"), "page 2 partners");
  console.log(`PASS admin-fidelity U9: ${pages} pages → ${pdfPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
