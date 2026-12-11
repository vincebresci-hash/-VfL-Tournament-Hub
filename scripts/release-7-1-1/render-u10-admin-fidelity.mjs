/**
 * Admin-fidelity U10 NGC PDF: real prod topology (champions-league, cutoff 16,
 * lpt 5, 3 fields, 45 league + 16 KO, 18 participants). Same CL-multi Top16
 * pagination band as U13 — Owner FAIL path for U10.
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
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

const TOURNAMENT_ID = "308f82ec-7443-4979-9736-162ce2bf2007";
const STORED_FORMAT = "champions-league";

// Public Ligatabelle roster (u10-kreissparkassen-next-generation-cup).
const TEAMS = [
  "SV Böblingen",
  "SGM Täle",
  "TSG Balingen",
  "1. FC Eislingen E3",
  "TSV Jesingen II",
  "FSV Waldebene-Ost",
  "FC Kempten U10-I",
  "Gsv Maichingen",
  "Vfl Pfullingen 1",
  "Fv Bad Urach",
  "Sportvereinigung Feuerbach",
  "VfL Kirchheim",
  "FSV Waiblingen",
  "TSV Neu-Ulm",
  "1. Göppinger Sv",
  "Vfl Pfullingen 2",
  "SV Fellbach",
  "1.FC Normannia Gmünd",
];

const FIELDS = [
  "Kreissparkasse Esslingen-Nürtingen Court",
  "LMN Stuckateure Court",
  "Martin Zimmermann Fenster Court",
];

function printCss() {
  return `
    @page {
      size: A4 landscape;
      margin: 13mm 10mm 14mm;
      @top-left { content: "VfL Kirchheim/Teck · Tournament Hub"; color: ${NAVY}; font-size: 9px; font-weight: 700; }
      @top-right { content: "Offizieller Turnierspielplan"; color: ${BLUE}; font-size: 9px; }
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
    .pdf-secondary-at-standings .pdf-standings-section { break-before: page; page-break-before: always; }
    .pdf-secondary-at-standings .pdf-knockout-section { break-before: avoid; page-break-before: avoid; }
    .pdf-pack-secondary-page .pdf-standings-section { margin-top: 4px; }
    .pdf-pack-secondary-page .pdf-standings-table th { padding: 1px 3px; font-size: 7px; }
    .pdf-pack-secondary-page .pdf-standings-table td { padding: 1px 3px; font-size: 7.4px; line-height: 1.05; }
    .pdf-pack-secondary-page .pdf-knockout-schedule th { padding: 1px 3px; font-size: 7px; }
    .pdf-pack-secondary-page .pdf-knockout-schedule td { padding: 1px 3px; font-size: 7.4px; line-height: 1.05; }
    .pdf-pack-secondary-page .pdf-result-box { width: 16px !important; height: 11px !important; }
    .pdf-tertiary-bracket .pdf-knockout-schedule { break-before: avoid; page-break-before: avoid; break-after: avoid; page-break-after: avoid; }
    .pdf-tertiary-bracket .pdf-bracket-block { break-before: page; page-break-before: always; margin-top: 4px; }
    .pdf-tertiary-bracket .pdf-partners-block { break-before: avoid; page-break-before: avoid; break-inside: avoid; page-break-inside: avoid; margin-top: 6px; padding-top: 4px; }
    .pdf-tertiary-bracket .pdf-partners-row { break-inside: avoid; page-break-inside: avoid; }
    .pdf-tertiary-bracket.pdf-pack-secondary-page .pdf-standings-table th { padding: 0 2px; font-size: 6.5px; }
    .pdf-tertiary-bracket.pdf-pack-secondary-page .pdf-standings-table td { padding: 0 2px; font-size: 7px; line-height: 1.02; }
    .pdf-tertiary-bracket.pdf-pack-secondary-page .pdf-knockout-schedule th { padding: 0 2px; font-size: 6.5px; }
    .pdf-tertiary-bracket.pdf-pack-secondary-page .pdf-knockout-schedule td { padding: 0 2px; font-size: 7px; line-height: 1.02; }
    .pdf-tertiary-bracket.pdf-pack-secondary-page .pdf-result-box { width: 14px !important; height: 10px !important; }
    .pdf-tertiary-bracket.pdf-keep-standings .pdf-standings-table { break-inside: auto; page-break-inside: auto; }
    .pdf-tertiary-bracket .pdf-standings-unit { break-inside: auto; page-break-inside: auto; }
    .pdf-tertiary-bracket .pdf-partner-logo { height: 42px; }
    .pdf-tertiary-bracket .pdf-bracket { gap: 6px; min-height: 0; }
    .pdf-tertiary-bracket .pdf-bracket-match { padding: 1px 3px; font-size: 7.5px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi th { padding-top: 0; padding-bottom: 0; font-size: 6.5px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi td { padding-top: 0; padding-bottom: 0; font-size: 6.8px; line-height: 1.0; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-content-section { margin-top: 2px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-document-header { gap: 5px; padding-bottom: 2px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-main-sponsor .logo { height: 58px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-club-logo { width: 42px; height: 42px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-result-box { width: 10px !important; height: 8px !important; }
    .pdf-pack-primary-page:not(.pdf-secondary-at-standings) .pdf-standings-section { break-before: avoid; page-break-before: avoid; }
    .pdf-document-header { display: flex; align-items: center; gap: 9px; border-bottom: 3px solid ${YELLOW}; padding-bottom: 6px; }
    .pdf-club-logo { width: 62px; height: 62px; background: ${BLUE_ROW}; border: 1px solid ${BORDER}; display:flex; align-items:center; justify-content:center; font-weight: 800; color: ${NAVY}; }
    .pdf-main-sponsor { width: 245px; text-align: center; flex: none; }
    .pdf-main-sponsor .logo { height: 94px; border: 1px dashed ${BORDER}; display:flex; align-items:center; justify-content:center; font-weight: 700; color: ${NAVY}; }
    .pdf-live-qr { width: 64px; height: 64px; border: 2px solid ${NAVY}; display:flex; align-items:center; justify-content:center; font-size: 9px; font-weight: 800; }
    .pdf-partners-block { margin-top: 10px; border-top: 1px solid ${BORDER}; padding-top: 8px; }
    .pdf-partners-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; width: 100%; }
    .pdf-partner-logo { width: 100%; height: 58px; border: 1px solid ${BORDER}; display:flex; align-items:center; justify-content:center; font-size: 9px; font-weight: 700; color: ${NAVY}; }
    .pdf-bracket { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin-top: 8px; }
    .pdf-bracket-match { border: 1px solid ${BORDER}; border-left: 4px solid ${YELLOW}; padding: 4px 6px; break-inside: avoid; }
    .pdf-qualification-hint { font-size: 9.5px; color: #5a6a85; margin: 6px 0 0; }
    table { width: 100%; border-collapse: collapse; }
  `;
}

async function pageTextsFromPdf(browser, pdfPath) {
  const page = await browser.newPage();
  const pdfData = await readFile(pdfPath);
  const b64 = pdfData.toString("base64");
  await page.setContent(
    `<!doctype html><html><body style="margin:0">
    <script type="module">
      import * as pdfjs from 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.min.mjs';
      pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.worker.min.mjs';
      const data = Uint8Array.from(atob('${b64}'), c => c.charCodeAt(0));
      const doc = await pdfjs.getDocument({ data }).promise;
      window.__PAGE_COUNT__ = doc.numPages;
      window.__PAGE_TEXT__ = [];
      window.__PNGS__ = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const p = await doc.getPage(i);
        const text = await p.getTextContent();
        window.__PAGE_TEXT__.push(text.items.map(it => it.str).join(' ').replace(/\\s+/g, ' ').trim());
        const vp = p.getViewport({ scale: 1.15 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width; canvas.height = vp.height;
        await p.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        window.__PNGS__.push(canvas.toDataURL('image/png'));
      }
      window.__DONE__ = true;
    </script></body></html>`,
    { waitUntil: "networkidle" },
  );
  await page.waitForFunction(() => window.__DONE__ === true, null, { timeout: 180_000 });
  const pages = await page.evaluate(() => window.__PAGE_COUNT__);
  const texts = await page.evaluate(() => window.__PAGE_TEXT__);
  const pngs = await page.evaluate(() => window.__PNGS__);
  await page.close();
  return { pages, texts, pngs };
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const layout = resolvePdfLayout({
    competitionFormat: STORED_FORMAT,
    groupCount: 1,
    fieldCount: 3,
    ageGroup: "U10",
    playFormat: "5 gegen 5",
  });
  assert.equal(layout, "cl-multi");
  const plan = planPdfPagination({
    layout,
    participantCount: 18,
    leagueMatchCount: 45,
    knockoutMatchCount: 16,
    fieldCount: 3,
    hasStandings: true,
  });
  assert.equal(plan.tertiaryBracketPage, true);
  assert.equal(plan.secondaryPageStartsAt, "standings");
  assert.equal(plan.expectedMinPages, 3);
  assert.equal(plan.expectedMaxPages, 3);

  const classes = [
    "pdf-root",
    "pdf-layout-cl-multi",
    plan.densityClass,
    "pdf-force-knockout-page",
    "pdf-secondary-at-standings",
    "pdf-keep-standings",
    "pdf-pack-primary-page",
    "pdf-pack-secondary-page",
    "pdf-tertiary-bracket",
  ].join(" ");

  const slots = 15;
  const leagueRows = Array.from({ length: slots }, (_, slot) => {
    const hour = 14 + Math.floor((slot * 10) / 60);
    const min = String((slot * 10) % 60).padStart(2, "0");
    const cells = FIELDS.map((_, field) => {
      const i = slot * 3 + field;
      const home = TEAMS[i % TEAMS.length];
      const away = TEAMS[(i + 4) % TEAMS.length];
      return `<td><span style="color:${BLUE};font-weight:700">#${i + 1}</span> ${home} – ${away} <span class="pdf-result-box" style="display:inline-block;width:16px;height:13px;border:1.5px solid ${BLUE}"></span></td>`;
    }).join("");
    return `<tr style="background:${slot % 2 ? BLUE_ROW : "white"}"><td><strong>${String(hour).padStart(2, "0")}:${min} Uhr</strong></td>${cells}</tr>`;
  }).join("");

  const koRounds = [
    ...Array.from({ length: 8 }, (_, i) => ({ round: "Achtelfinale", home: `Platz ${i + 1}`, away: `Platz ${16 - i}` })),
    ...Array.from({ length: 4 }, (_, i) => ({ round: "Viertelfinale", home: `Sieger AF ${i * 2 + 1}`, away: `Sieger AF ${i * 2 + 2}` })),
    { round: "Halbfinale", home: "Sieger VF 1", away: "Sieger VF 2" },
    { round: "Halbfinale", home: "Sieger VF 3", away: "Sieger VF 4" },
    { round: "Finale", home: "Sieger HF 1", away: "Sieger HF 2" },
    { round: "Spiel um Platz 3", home: "Verlierer HF 1", away: "Verlierer HF 2" },
  ];

  const koTable = koRounds
    .map(
      (m, i) =>
        `<tr style="background:${i % 2 ? BLUE_ROW : "white"}"><td>${46 + i}</td><td>${i >= 14 ? "17:35 Uhr" : i >= 12 ? "17:25 Uhr" : "Termin offen"}</td><td>${FIELDS[i % 3]}</td><td>${m.round}</td><td><strong>${m.home}</strong></td><td><strong>${m.away}</strong></td><td><span class="pdf-result-box" style="display:inline-block;width:26px;height:18px;border:1.75px solid ${BLUE}"></span> <b>:</b> <span class="pdf-result-box" style="display:inline-block;width:26px;height:18px;border:1.75px solid ${BLUE}"></span></td></tr>`,
    )
    .join("");

  const bracketCols = ["Achtelfinale", "Viertelfinale", "Halbfinale", "Finale"].map((label) => {
    const items = koRounds.filter((m) => m.round === label || (label === "Finale" && m.round.includes("Platz")));
    return `<section><h3 style="margin:0 0 4px;color:${NAVY};font-size:10px;text-transform:uppercase">${label}</h3>
      ${items.map((m) => `<article class="pdf-bracket-match"><div style="font-size:7px;color:#66758d">${m.round}</div><div style="font-weight:600">${m.home}</div><div style="font-weight:600">${m.away}</div></article>`).join("")}
    </section>`;
  }).join("");

  const partners = `<div class="pdf-partners-block"><p style="margin:0 0 6px;color:#66758d;font-size:7px;font-weight:700;text-transform:uppercase">Partner</p>
    <div class="pdf-partners-row">
      <div class="pdf-partner-logo">Soccer-Teck</div>
      <div class="pdf-partner-logo">BeRa</div>
      <div class="pdf-partner-logo">JAKO</div>
      <div class="pdf-partner-logo">Intersport Räpple</div>
    </div></div>`;

  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${printCss()}</style></head>
  <body><div class="${classes}">
    <div class="pdf-document-header">
      <div class="pdf-club-logo">VfL</div>
      <div style="flex:1">
        <h1 style="margin:0;color:${NAVY};font-size:16px;font-weight:800">U10 – Kreissparkassen Next Generpation Cup</h1>
        <p style="margin:3px 0 0;font-size:11px;color:#44546f">03.01.2027 · ab 09:00 Uhr · Soccer-Teck</p>
        <p style="margin:2px 0 0;color:${BLUE};font-size:11px;font-weight:600">Champions League · 10 Min · 3 Felder · 5 Spiele/Team · Top 16</p>
      </div>
      <div class="pdf-main-sponsor"><p style="margin:0 0 3px;color:#66758d;font-size:7px;font-weight:700;text-transform:uppercase">Präsentiert von</p><div class="logo">Kreissparkasse</div></div>
      <div class="pdf-live-qr">QR<br/>LIVE</div>
    </div>
    <section class="pdf-content-section" style="margin-top:8px">
      <h2>Teilnehmer (18)</h2>
      <ol style="column-count:3;font-size:7.4px;line-height:1.02;margin:0;padding-left:16px">${TEAMS.map((t) => `<li>${t}</li>`).join("")}</ol>
    </section>
    <section class="pdf-content-section pdf-schedule-section" style="margin-top:6px">
      <h2>Ligaphase – Spielplan</h2>
      <table><thead><tr><th>Anstoß</th>${FIELDS.map((f) => `<th>${f}</th>`).join("")}</tr></thead><tbody>${leagueRows}</tbody></table>
    </section>
    <section class="pdf-standings-section pdf-content-section" style="margin-top:10px">
      <h2>Gesamttabelle (Ligaphase)</h2>
      <div class="pdf-standings-unit pdf-standings-with-hint">
        <div class="pdf-standings-table"><table style="border:1px solid ${BORDER}"><thead><tr><th>Pl.</th><th>Mannschaft</th><th>Sp</th><th>S</th><th>U</th><th>N</th><th>Tore</th><th>Diff</th><th>Pkt</th></tr></thead>
        <tbody>${TEAMS.map((name, index) => `<tr style="background:${index < 16 ? "#fff6cc" : index % 2 ? BLUE_ROW : "white"}"><td><strong>${index + 1}</strong></td><td><strong>${name}</strong></td><td>0</td><td>0</td><td>0</td><td>0</td><td>0:0</td><td>0</td><td><strong>0</strong></td></tr>`).join("")}</tbody></table></div>
        <p class="pdf-qualification-hint">Noch keine Spiele absolviert – die Qualifikationsplätze stehen erst nach Abschluss der Ligaphase fest.</p>
      </div>
    </section>
    <section class="pdf-knockout-section" style="margin-top:10px">
      <div class="pdf-knockout-schedule"><h2>Endrunden-Spielplan</h2>
        <table><thead><tr><th>Nr.</th><th>Anstoß</th><th>Feld</th><th>Runde</th><th>Team 1</th><th>Team 2</th><th>Ergebnis</th></tr></thead><tbody>${koTable}</tbody></table>
      </div>
      <div class="pdf-bracket-block"><h2>K.-o.-Runde (Endrunde)</h2><div class="pdf-bracket">${bracketCols}</div>${partners}</div>
    </section>
  </div></body></html>`;

  const chromeCandidates = [
    process.env.PLAYWRIGHT_CHROME_PATH,
    `${process.env.LOCALAPPDATA}\\ms-playwright\\chromium-1228\\chrome-win64\\chrome.exe`,
  ].filter(Boolean);
  const executablePath = chromeCandidates.find((path) => existsSync(path));
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: "load" });
  const pdfPath = join(OUT, "u10-admin-fidelity.pdf");
  const pdfBuffer = await page.pdf({ printBackground: true, preferCSSPageSize: true });
  await writeFile(pdfPath, pdfBuffer);
  await page.close();

  const { pages, texts, pngs } = await pageTextsFromPdf(browser, pdfPath);
  for (let i = 0; i < pngs.length; i++) {
    await writeFile(join(OUT, `u10-admin-fidelity-p${i + 1}.png`), Buffer.from(pngs[i].split(",")[1], "base64"));
  }
  await browser.close();

  assert.equal(pages, 3, `U10 admin fidelity must be exactly 3 pages, got ${pages}`);
  assert.ok(texts[0].includes("#45") || texts[0].includes("45"), "page1 includes league match 45");
  assert.ok(!texts[0].includes("Gesamttabelle"), "page1 must not start standings");
  assert.ok(texts[1].includes("Gesamttabelle") && texts[1].includes("Endrunden"), "page2 standings+Endrunde");
  assert.ok(!/Partner|Soccer-Teck|JAKO/.test(texts[1]), "page2 must not isolate partners");
  assert.ok(/K\.-o\.|Achtelfinale|Finale/.test(texts[2]), "page3 bracket");
  assert.ok(/Partner|Soccer-Teck|JAKO/.test(texts[2]), "page3 partners with bracket");

  await writeFile(
    join(OUT, "u10-admin-fidelity-summary.json"),
    JSON.stringify(
      {
        status: "PASS",
        tournamentId: TOURNAMENT_ID,
        storedFormat: STORED_FORMAT,
        layout,
        pages,
        plan,
        pdf: pdfPath,
      },
      null,
      2,
    ),
  );
  console.log(`PASS u10-admin-fidelity: ${pages} pages`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
