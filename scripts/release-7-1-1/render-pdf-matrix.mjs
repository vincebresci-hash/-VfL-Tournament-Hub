/**
 * Release 7.1.1 — real Chromium PDF generator + page render for acceptance.
 * Uses the same print CSS contracts as SchedulePdfDocument (force KO page,
 * qualification hint attached to KO, densified CL-single, enlarged sponsors).
 *
 * Output: Release-7-1-1/artifacts/pdf/*.pdf and Release-7-1-1/artifacts/pdf-pages/*-pN.png
 */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { planPdfPagination } from "../../src/lib/schedule/pdf-layout.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_PDF = join(ROOT, "Release-7-1-1-Hotfix", "artifacts", "pdf");
const OUT_PAGES = join(ROOT, "Release-7-1-1-Hotfix", "artifacts", "pdf-pages");

const NAVY = "#0b2a5e";
const BLUE = "#0b4aa0";
const BLUE_ROW = "#eaf1fb";
const YELLOW = "#ffcc00";
const BORDER = "#c7d3e6";

function teams(n) {
  return Array.from({ length: n }, (_, i) => `Mannschaft ${String(i + 1).padStart(2, "0")}`);
}

function leagueRows(count, fieldCount = 1) {
  return Array.from({ length: count }, (_, i) => ({
    nr: i + 1,
    time: `${String(9 + Math.floor(i / fieldCount)).padStart(2, "0")}:${String((i * 12) % 60).padStart(2, "0")}`,
    field: `Feld ${(i % fieldCount) + 1}`,
    home: `Mannschaft ${String((i % 11) + 1).padStart(2, "0")}`,
    away: `Mannschaft ${String(((i + 3) % 11) + 1).padStart(2, "0")}`,
  }));
}

function koRows(cutoff) {
  const rows = [];
  let nr = 1;
  if (cutoff >= 8) {
    for (let i = 0; i < 4; i++) rows.push({ nr: nr++, round: "Viertelfinale", home: `Platz ${i + 1}`, away: `Platz ${8 - i}` });
  }
  if (cutoff >= 4) {
    for (let i = 0; i < 2; i++) rows.push({ nr: nr++, round: "Halbfinale", home: `Sieger VF${i * 2 + 1}`, away: `Sieger VF${i * 2 + 2}` });
  }
  rows.push({ nr: nr++, round: "Finale", home: "Sieger HF1", away: "Sieger HF2" });
  rows.push({ nr: nr++, round: "Spiel um Platz 3", home: "Verlierer HF1", away: "Verlierer HF2" });
  if (cutoff >= 16) {
    for (let i = 0; i < 8; i++) {
      rows.unshift({
        nr: 0,
        round: "Achtelfinale",
        home: `Platz ${i + 1}`,
        away: `Platz ${16 - i}`,
      });
    }
    rows.forEach((row, index) => {
      row.nr = index + 1;
    });
  }
  return rows;
}

const CASES = [
  {
    id: "bambini-small",
    title: "Bambini – klein",
    layout: "bambini",
    orientation: "portrait",
    participants: teams(8),
    league: leagueRows(12),
    standings: null,
    knockout: [],
    cutoff: null,
    expectPages: { min: 1, max: 1 },
    visual: "bambini",
  },
  {
    id: "bambini-medium",
    title: "Bambini – mittel",
    layout: "bambini",
    orientation: "portrait",
    participants: teams(12),
    league: leagueRows(18),
    standings: null,
    knockout: [],
    cutoff: null,
    expectPages: { min: 1, max: 1 },
    visual: "bambini",
  },
  {
    id: "bambini-large",
    title: "Bambini – groß",
    layout: "bambini",
    orientation: "portrait",
    participants: teams(16),
    league: leagueRows(28),
    standings: null,
    knockout: [],
    cutoff: null,
    expectPages: { min: 1, max: 2 },
    visual: "bambini",
  },
  {
    id: "round-robin-small",
    title: "Jeder gegen jeden – klein",
    layout: "round-robin",
    orientation: "portrait",
    participants: teams(6),
    league: leagueRows(15),
    standings: [{ title: "Gesamttabelle", rows: teams(6) }],
    knockout: [],
    cutoff: null,
    expectPages: { min: 1, max: 2 },
    visual: "round-robin",
  },
  {
    id: "round-robin-medium",
    title: "Jeder gegen jeden – mittel",
    layout: "round-robin",
    orientation: "portrait",
    participants: teams(12),
    league: leagueRows(28),
    standings: [{ title: "Gesamttabelle", rows: teams(12) }],
    knockout: [],
    cutoff: null,
    expectPages: { min: 2, max: 2 },
    visual: "round-robin",
  },
  {
    id: "round-robin-large",
    title: "Jeder gegen jeden – groß",
    layout: "round-robin",
    orientation: "portrait",
    participants: teams(16),
    league: leagueRows(66),
    standings: [{ title: "Gesamttabelle", rows: teams(16) }],
    knockout: [],
    cutoff: null,
    expectPages: { min: 2, max: 3 },
    visual: "round-robin",
  },
  {
    id: "classic-2-groups",
    title: "Klassisch – klein (2 Gruppen)",
    layout: "groups",
    orientation: "landscape",
    participants: teams(8),
    league: leagueRows(12, 2),
    standings: [
      { title: "Gruppe A", rows: teams(4) },
      { title: "Gruppe B", rows: teams(4).map((n, i) => `Mannschaft ${String(i + 5).padStart(2, "0")}`) },
    ],
    knockout: koRows(4),
    cutoff: 4,
    expectPages: { min: 2, max: 2 },
    visual: "groups",
  },
  {
    id: "classic-u8-10-1-ko4",
    title: "Klassisch – mittel (U8/U9 shape 10/2/20+4)",
    layout: "groups",
    orientation: "landscape",
    participants: teams(10),
    league: leagueRows(20, 1),
    standings: [
      { title: "Gruppe A", rows: teams(5) },
      { title: "Gruppe B", rows: teams(5).map((n, i) => `Mannschaft ${String(i + 6).padStart(2, "0")}`) },
    ],
    knockout: koRows(4),
    cutoff: 4,
    expectPages: { min: 2, max: 2 },
    critical: true,
    visual: "groups",
  },
  {
    id: "classic-large-16-2-ko8",
    title: "Klassisch – groß (16 Teams 2 Gruppen + VF)",
    layout: "groups",
    orientation: "landscape",
    participants: teams(16),
    league: leagueRows(40, 2),
    standings: [
      { title: "Gruppe A", rows: teams(8) },
      { title: "Gruppe B", rows: teams(8).map((n, i) => `Mannschaft ${String(i + 9).padStart(2, "0")}`) },
    ],
    knockout: koRows(8),
    cutoff: 8,
    expectPages: { min: 2, max: 3 },
    visual: "groups",
  },
  {
    id: "cl-10-1-top4",
    title: "CL – klein (10/1 Top 4)",
    layout: "cl-single",
    orientation: "portrait",
    participants: teams(10),
    league: leagueRows(20),
    standings: [{ title: "Liga", rows: teams(10) }],
    knockout: koRows(4),
    cutoff: 4,
    expectPages: { min: 2, max: 2 },
    visual: "cl",
  },
  {
    id: "cl-11-1-top8-u15",
    title: "CL – mittel (U15 11/1 Top 8)",
    layout: "cl-single",
    orientation: "portrait",
    participants: teams(11),
    league: leagueRows(22),
    standings: [{ title: "Liga", rows: teams(11) }],
    knockout: koRows(8),
    cutoff: 8,
    expectPages: { min: 2, max: 2 },
    critical: true,
    visual: "cl",
  },
  {
    id: "cl-16-2-top8",
    title: "CL – mittel-multi (16/2 Top 8)",
    layout: "cl-multi",
    orientation: "landscape",
    participants: teams(16),
    league: leagueRows(64, 2),
    standings: [{ title: "Liga", rows: teams(16) }],
    knockout: koRows(8),
    cutoff: 8,
    expectPages: { min: 2, max: 3 },
    visual: "cl",
  },
  {
    id: "cl-18-3-x5-top16",
    title: "CL – groß (U10/U13 18/3 ×5 Top 16)",
    layout: "cl-multi",
    orientation: "landscape",
    participants: teams(18),
    league: leagueRows(45, 3),
    standings: [{ title: "Liga", rows: teams(18) }],
    knockout: koRows(16),
    cutoff: 16,
    expectPages: { min: 3, max: 3 },
    critical: true,
    visual: "cl",
  },
  {
    id: "cl-18-3-x8-top16",
    title: "CL – groß denser (18/3 ×8 Top 16)",
    layout: "cl-multi",
    orientation: "landscape",
    participants: teams(18),
    league: leagueRows(72, 3),
    standings: [{ title: "Liga", rows: teams(18) }],
    knockout: koRows(16),
    cutoff: 16,
    expectPages: { min: 3, max: 4 },
    visual: "cl",
  },
];

/** Per-mode visual section contracts (text extracted from every rendered page). */
function assertVisualModeContract(entry, pageTexts, plan) {
  const all = pageTexts.join(" \n ");
  assert.ok(all.includes("VfL") || all.includes("Präsentiert"), `${entry.id}: shared VfL header/sponsor chrome`);
  if (entry.visual === "bambini") {
    assert.ok(/Spielplan|Teilnehmer|Mannschaft/.test(all), `${entry.id}: Bambini schedule content`);
    assert.ok(!/Gesamttabelle|Gruppe A|Endrunden|Viertelfinale|Achtelfinale/.test(all), `${entry.id}: Bambini must omit tables/KO`);
    assert.equal(plan.expectedMinPages >= 1, true);
  } else if (entry.visual === "round-robin") {
    assert.ok(/Spielplan|Anstoß/.test(all), `${entry.id}: RR schedule`);
    assert.ok(/Gesamttabelle|Pkt/.test(all), `${entry.id}: RR Gesamttabelle`);
    assert.ok(!/Endrunden|Achtelfinale|Viertelfinale/.test(all), `${entry.id}: RR must omit KO`);
  } else if (entry.visual === "groups") {
    assert.ok(/Spielplan|Anstoß/.test(all), `${entry.id}: groups schedule`);
    assert.ok(/Gruppe A|Tabellen|Pkt/.test(all), `${entry.id}: group tables`);
    assert.ok(/Endrunden|Halbfinale|Finale|Viertelfinale/.test(all), `${entry.id}: classic KO`);
  } else if (entry.visual === "cl") {
    assert.ok(/Spielplan|Anstoß|Ligaphase/.test(all), `${entry.id}: CL league`);
    assert.ok(/Gesamttabelle|Pkt|Liga/.test(all), `${entry.id}: CL table`);
    assert.ok(/Endrunden|Finale|Viertelfinale|Achtelfinale|K\.-o\./.test(all), `${entry.id}: CL KO`);
  }
}

function printCss(orientation, plan) {
  return `
    @page {
      size: A4 ${orientation};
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
    .pdf-standings-unit h3 { break-after: avoid; page-break-after: avoid; }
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
    .pdf-tertiary-bracket .pdf-knockout-schedule { break-before: avoid; page-break-before: avoid; break-after: avoid; page-break-after: avoid; }
    .pdf-tertiary-bracket .pdf-bracket-block { break-before: page; page-break-before: always; margin-top: 4px; }
    .pdf-tertiary-bracket .pdf-partners-block { break-before: avoid; page-break-before: avoid; break-inside: avoid; page-break-inside: avoid; margin-top: 6px; padding-top: 4px; }
    .pdf-tertiary-bracket .pdf-partners-row { break-inside: avoid; page-break-inside: avoid; }
    .pdf-tertiary-bracket.pdf-pack-secondary-page .pdf-standings-table th { padding: 0 2px; font-size: 6.5px; }
    .pdf-tertiary-bracket.pdf-pack-secondary-page .pdf-standings-table td { padding: 0 2px; font-size: 7px; line-height: 1.02; }
    .pdf-tertiary-bracket.pdf-pack-secondary-page .pdf-knockout-schedule th { padding: 0 2px; font-size: 6.5px; }
    .pdf-tertiary-bracket.pdf-pack-secondary-page .pdf-knockout-schedule td { padding: 0 2px; font-size: 7px; line-height: 1.02; }
    .pdf-tertiary-bracket.pdf-pack-secondary-page .pdf-result-box { width: 14px !important; height: 10px !important; }
    .pdf-tertiary-bracket .pdf-partner-logo { height: 42px; }
    .pdf-tertiary-bracket.pdf-keep-standings .pdf-standings-table { break-inside: auto; page-break-inside: auto; }
    .pdf-related-block, .pdf-qualification-hint, .pdf-standings-with-hint { break-inside: avoid; page-break-inside: avoid; }
    .pdf-qualification-hint { break-before: avoid; page-break-before: avoid; font-size: 9.5px; color: #5a6a85; margin: 6px 0 0; }
    .pdf-partners-block { break-before: avoid; page-break-before: avoid; margin-top: 10px; border-top: 1px solid ${BORDER}; padding-top: 8px; }
    .pdf-partners-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; align-items: center; width: 100%; }
    .pdf-partner-logo { width: 100%; height: 58px; border: 1px solid ${BORDER}; display:flex; align-items:center; justify-content:center; font-size: 10px; font-weight: 700; color: ${NAVY}; }
    .pdf-density-compact .pdf-content-section { margin-top: 5px; }
    .pdf-density-compact td { padding-top: 1.6px; padding-bottom: 1.6px; }
    .pdf-pack-primary-page .pdf-document-header { gap: 7px; padding-bottom: 4px; }
    .pdf-pack-primary-page .pdf-club-logo { width: 54px; height: 54px; }
    .pdf-pack-primary-page .pdf-main-sponsor { width: 220px; }
    .pdf-pack-primary-page .pdf-main-sponsor .logo { height: 78px; }
    .pdf-pack-primary-page .pdf-content-section { margin-top: 4px; }
    .pdf-pack-primary-page th { padding-top: 2px; padding-bottom: 2px; font-size: 7.6px; }
    .pdf-pack-primary-page td { padding-top: 1px; padding-bottom: 1px; font-size: 7.7px; line-height: 1.05; }
    .pdf-pack-primary-page .pdf-result-box { width: 18px; height: 13px; }
    .pdf-pack-primary-page:not(.pdf-secondary-at-standings) .pdf-standings-section { margin-top: 4px; break-before: avoid; page-break-before: avoid; }
    .pdf-pack-primary-page .pdf-schedule-section { break-after: avoid; page-break-after: avoid; }
    .pdf-layout-cl-single.pdf-secondary-at-standings.pdf-pack-secondary-page .pdf-standings-table th { padding: 0 2px; font-size: 6.8px; }
    .pdf-layout-cl-single.pdf-secondary-at-standings.pdf-pack-secondary-page .pdf-standings-table td { padding: 0 2px; font-size: 7.2px; line-height: 1.02; }
    .pdf-layout-cl-single.pdf-secondary-at-standings.pdf-pack-secondary-page .pdf-knockout-schedule th { padding: 0 2px; font-size: 6.8px; }
    .pdf-layout-cl-single.pdf-secondary-at-standings.pdf-pack-secondary-page .pdf-knockout-schedule td { padding: 0 2px; font-size: 7.2px; line-height: 1.02; }
    .pdf-layout-cl-single.pdf-secondary-at-standings.pdf-pack-secondary-page .pdf-result-box { width: 14px !important; height: 10px !important; }
    .pdf-layout-round-robin th, .pdf-layout-round-robin td { padding-top: 2px; padding-bottom: 2px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi th { padding-top: 0; padding-bottom: 0; font-size: 6.5px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi td { padding-top: 0; padding-bottom: 0; font-size: 6.8px; line-height: 1.0; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-content-section { margin-top: 2px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi h2 { margin-bottom: 1px; font-size: 10px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-document-header { gap: 5px; padding-bottom: 2px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-main-sponsor { width: 190px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-main-sponsor .logo { height: 58px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-club-logo { width: 42px; height: 42px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-live-qr { width: 52px; height: 52px; }
    .pdf-pack-primary-page.pdf-layout-cl-multi .pdf-result-box { width: 10px !important; height: 8px !important; }
    .pdf-document-header { display: flex; align-items: center; gap: 9px; border-bottom: 3px solid ${YELLOW}; padding-bottom: 6px; }
    .pdf-club-logo { width: 62px; height: 62px; background: ${BLUE_ROW}; border: 1px solid ${BORDER}; display:flex; align-items:center; justify-content:center; font-size: 10px; font-weight: 800; color: ${NAVY}; }
    .pdf-main-sponsor { width: 245px; text-align: center; flex: none; }
    .pdf-main-sponsor .logo { height: 94px; border: 1px dashed ${BORDER}; display:flex; align-items:center; justify-content:center; font-weight: 700; color: ${NAVY}; }
    .pdf-live-qr { width: 64px; height: 64px; border: 2px solid ${NAVY}; display:flex; align-items:center; justify-content:center; font-size: 9px; font-weight: 800; }
    .pdf-bracket { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 8px; }
    .pdf-bracket-match { border: 1px solid ${BORDER}; border-left: 4px solid ${YELLOW}; padding: 4px 6px; break-inside: avoid; }
    table { width: 100%; border-collapse: collapse; }
    .meta { color: ${BLUE}; font-size: 11px; font-weight: 600; margin: 2px 0 0; }
    .hint-orphan-probe { /* marker class for regression scanners */ }
    ${plan.densityClass === "pdf-density-compact" ? ".pdf-root td { font-size: 8px; }" : ""}
  `;
}

function renderCase(entry) {
  const fieldCountForPlan = entry.layout === "cl-multi" ? (entry.id.includes("18-3") ? 3 : 2) : 1;
  const plan = planPdfPagination({
    layout: entry.layout,
    participantCount: entry.participants.length,
    leagueMatchCount: entry.league.length,
    knockoutMatchCount: entry.knockout.length,
    fieldCount: fieldCountForPlan,
    hasStandings: Boolean(entry.standings),
  });
  const forceKo = plan.forceKnockoutPage;
  // Mirror SchedulePdfDocument: RR standings secondary must apply without KO.
  const secondaryAt = plan.secondaryPageStartsAt ?? (forceKo ? "knockout" : null);
  const attachHint = plan.attachQualificationHintToKnockout && forceKo;
  const packPrimary = plan.packPrimaryPage;
  const standingsMulti =
    plan.standingsMultiColumn && Array.isArray(entry.standings) && entry.standings.length > 1;
  const classes = [
    "pdf-root",
    `pdf-layout-${entry.layout}`,
    plan.densityClass,
    entry.participants.length <= 10 ? "pdf-small-tournament" : "",
    forceKo ? "pdf-force-knockout-page" : "",
    secondaryAt === "standings" ? "pdf-secondary-at-standings" : "",
    secondaryAt === "knockout" ? "pdf-secondary-at-knockout" : "",
    plan.keepStandingsTogether ? "pdf-keep-standings" : "",
    packPrimary ? "pdf-pack-primary-page" : "",
    standingsMulti ? "pdf-standings-multi-column" : "",
    plan.packSecondaryPage ? "pdf-pack-secondary-page" : "",
    plan.tertiaryBracketPage ? "pdf-tertiary-bracket" : "",
    attachHint ? "pdf-hint-with-knockout" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const hintText =
    "Noch keine Spiele absolviert – die Qualifikationsplätze stehen erst nach Abschluss der Ligaphase fest.";

  // cl-multi uses a timeslot×field timeline (much denser than one row per match).
  const fieldCount = entry.layout === "cl-multi" ? (entry.id.includes("18-3") ? 3 : 2) : 1;
  let leagueTable;
  if (entry.layout === "cl-multi") {
    const slots = Math.ceil(entry.league.length / fieldCount);
    const fieldHeaders = Array.from({ length: fieldCount }, (_, i) => `<th>Feld ${i + 1}</th>`).join("");
    const rows = Array.from({ length: slots }, (_, slot) => {
      const cells = Array.from({ length: fieldCount }, (_, field) => {
        const match = entry.league[slot * fieldCount + field];
        if (!match) return "<td>—</td>";
        return `<td><span style="color:${BLUE};font-weight:700">#${match.nr}</span> ${match.home} – ${match.away} <span class="pdf-result-box" style="display:inline-block;width:16px;height:13px;border:1.5px solid ${BLUE};vertical-align:middle"></span></td>`;
      }).join("");
      const time = entry.league[slot * fieldCount]?.time ?? "—";
      return `<tr style="background:${slot % 2 ? BLUE_ROW : "white"}"><td><strong>${time}</strong></td>${cells}</tr>`;
    }).join("");
    leagueTable = `<table><thead><tr><th>Anstoß</th>${fieldHeaders}</tr></thead><tbody>${rows}</tbody></table>`;
  } else {
    // Match admin SchedulePdfDocument result boxes (26×18) — pack CSS shrinks them.
    leagueTable = `
    <table>
      <thead><tr><th>Nr.</th><th>Anstoß</th><th>Feld</th><th>Team 1</th><th>Team 2</th><th>Ergebnis</th></tr></thead>
      <tbody>
        ${entry.league
          .map(
            (m, i) =>
              `<tr style="background:${i % 2 ? BLUE_ROW : "white"}"><td>${m.nr}</td><td>${m.time}</td><td>${m.field}</td><td><strong>${m.home}</strong></td><td><strong>${m.away}</strong></td><td><span class="pdf-result-box" style="display:inline-block;width:26px;height:18px;border:1.75px solid ${BLUE};border-radius:2px"></span> <b>:</b> <span class="pdf-result-box" style="display:inline-block;width:26px;height:18px;border:1.75px solid ${BLUE};border-radius:2px"></span></td></tr>`,
          )
          .join("")}
      </tbody>
    </table>`;
  }

  const standingsHtml = entry.standings
    ? `<div class="${standingsMulti ? "pdf-standings-grid" : ""}">${entry.standings
        .map((table) => {
          const rows = table.rows
            .map(
              (name, index) =>
                `<tr style="background:${index < (entry.cutoff ?? 0) ? "#fff6cc" : index % 2 ? BLUE_ROW : "white"}"><td><strong>${index + 1}</strong></td><td><strong>${name}</strong></td><td>0</td><td>0</td><td>0</td><td>0</td><td>0:0</td><td>0</td><td><strong>0</strong></td></tr>`,
            )
            .join("");
          return `<div class="pdf-standings-unit ${!attachHint && entry.layout.startsWith("cl") ? "pdf-standings-with-hint" : ""}" style="margin-top:${standingsMulti ? "0" : "10px"}">
            <h3 style="color:${NAVY};font-size:12px;margin:0 0 5px">${table.title}</h3>
            <div class="pdf-standings-table"><table style="border:1px solid ${BORDER}"><thead><tr><th>Pl.</th><th>Mannschaft</th><th>Sp</th><th>S</th><th>U</th><th>N</th><th>Tore</th><th>Diff</th><th>Pkt</th></tr></thead><tbody>${rows}</tbody></table></div>
            ${
              !attachHint && entry.layout.startsWith("cl")
                ? `<p class="pdf-qualification-hint">${hintText}</p>`
                : ""
            }
          </div>`;
        })
        .join("")}</div>`
    : "";

  const koTable =
    entry.knockout.length > 0
      ? `<table>
        <thead><tr><th>Nr.</th><th>Anstoß</th><th>Feld</th><th>Runde</th><th>Team 1</th><th>Team 2</th><th>Ergebnis</th></tr></thead>
        <tbody>
          ${entry.knockout
            .map(
              (m, i) =>
                `<tr style="background:${i % 2 ? BLUE_ROW : "white"}"><td>${m.nr}</td><td>Termin offen</td><td>Feld 1</td><td>${m.round}</td><td><strong>${m.home}</strong></td><td><strong>${m.away}</strong></td><td>—</td></tr>`,
            )
            .join("")}
        </tbody>
      </table>`
      : "";

  const bracket =
    entry.knockout.length > 0
      ? `<div class="pdf-bracket">${entry.knockout
          .slice(0, Math.min(entry.knockout.length, 8))
          .map(
            (m) =>
              `<article class="pdf-bracket-match"><div style="font-size:8px;color:#66758d">${m.round}</div><div style="font-weight:600;font-size:9px">${m.home}</div><div style="font-weight:600;font-size:9px">${m.away}</div></article>`,
          )
          .join("")}</div>`
      : "";

  const partners =
    entry.layout !== "bambini"
      ? `<div class="pdf-partners-block"><p style="margin:0 0 6px;color:#66758d;font-size:7px;font-weight:700;text-transform:uppercase">Partner</p>
          <div class="pdf-partners-row">
            <div class="pdf-partner-logo">Soccer-Teck</div>
            <div class="pdf-partner-logo">BeRa</div>
            <div class="pdf-partner-logo">JAKO</div>
            <div class="pdf-partner-logo">Intersport Räpple</div>
          </div>
        </div>`
      : "";

  const knockoutSection =
    entry.knockout.length > 0
      ? `<section class="pdf-knockout-section" style="margin-top:16px">
          ${
            attachHint && entry.layout.startsWith("cl")
              ? `<div class="pdf-related-block pdf-knockout-lead"><p class="pdf-qualification-hint">${hintText}</p></div>`
              : ""
          }
          <div class="pdf-knockout-schedule"><h2>Endrunden-Spielplan</h2>${koTable}</div>
          <div class="pdf-bracket-block"><h2>K.-o.-Runde (Endrunde)</h2>${bracket}${
            plan.tertiaryBracketPage ? partners : ""
          }</div>
          ${plan.tertiaryBracketPage ? "" : partners}
        </section>`
      : partners;

  return {
    plan,
    attachHint,
    forceKo,
    html: `<!doctype html><html><head><meta charset="utf-8"><style>${printCss(entry.orientation, plan)}</style></head>
      <body><div class="${classes}" data-pdf-case="${entry.id}" data-pdf-expected-pages="${plan.expectedMinPages}-${plan.expectedMaxPages}">
        <div class="pdf-document-header">
          <div class="pdf-club-logo">VfL</div>
          <div style="flex:1">
            <h1 style="margin:0;color:${NAVY};font-size:18px;font-weight:800">${entry.title}</h1>
            <p style="margin:3px 0 0;font-size:11px;color:#44546f">06.12.2026 · Kirchheim/Teck</p>
            <p class="meta">${entry.layout} · ${entry.participants.length} Teams · ${entry.league.length} Liga · ${entry.knockout.length} KO</p>
          </div>
          <div class="pdf-main-sponsor"><p style="margin:0 0 3px;color:#66758d;font-size:7px;font-weight:700;text-transform:uppercase">Präsentiert von</p><div class="logo">Hauptsponsor</div></div>
          <div class="pdf-live-qr">QR<br/>LIVE</div>
        </div>
        <section class="pdf-content-section" style="margin-top:11px">
          <h2>Teilnehmer (${entry.participants.length})</h2>
          <ol style="column-count:${entry.participants.length > 12 ? 3 : 2};font-size:8.5px;line-height:1.15">
            ${entry.participants.map((p) => `<li>${p}</li>`).join("")}
          </ol>
        </section>
        <section class="pdf-content-section pdf-schedule-section" style="margin-top:13px">
          <h2>${entry.layout.startsWith("cl") ? "Ligaphase – Spielplan" : "Spielplan"}</h2>
          ${leagueTable}
        </section>
        ${
          entry.standings
            ? `<section class="pdf-standings-section pdf-content-section" style="margin-top:16px"><h2>${entry.layout.startsWith("cl") ? "Gesamttabelle (Ligaphase)" : "Tabellen"}</h2>${standingsHtml}</section>`
            : ""
        }
        ${knockoutSection}
      </div></body></html>`,
  };
}

function countPdfPages(buffer) {
  const text = buffer.toString("latin1");
  const matches = text.match(/\/Type\s*\/Page(?!s)\b/g);
  return matches ? matches.length : 0;
}

async function renderPdfPages(browser, pdfPath, pagePrefix) {
  const page = await browser.newPage();
  const pdfData = await (await import("node:fs/promises")).readFile(pdfPath);
  const b64 = pdfData.toString("base64");

  await page.setContent(`<!doctype html><html><body style="margin:0;background:#333">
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
  const actualPages = await page.evaluate(() => window.__PAGE_COUNT__);
  const pageTexts = await page.evaluate(() => window.__PAGE_TEXT__);

  for (let i = 1; i <= actualPages; i++) {
    await page.setContent(`<!doctype html><html><body style="margin:0;background:#fff">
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
        window.__SHOT_READY__ = true;
      </script></body></html>`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.__SHOT_READY__ === true, null, { timeout: 60_000 });
    await page.locator("#c").screenshot({ path: join(OUT_PAGES, `${pagePrefix}-p${i}.png`) });
  }

  await page.close();
  return pageTexts;
}

function assertNoHintOnlyPage(pageTexts, caseId) {
  const hintNeedle = "Qualifikationsplätze stehen erst nach Abschluss";
  for (let i = 0; i < pageTexts.length; i++) {
    const text = pageTexts[i] ?? "";
    const hasHint = text.includes(hintNeedle) || text.includes("Qualifikationsbereich");
    if (!hasHint) continue;
    const hasLeagueOrKo =
      text.includes("Endrunden") ||
      text.includes("Viertelfinale") ||
      text.includes("Halbfinale") ||
      text.includes("Finale") ||
      text.includes("Ligaphase") ||
      text.includes("Gesamttabelle") ||
      text.includes("Mannschaft 01") ||
      text.includes("Partner");
    assert.ok(
      hasLeagueOrKo,
      `${caseId}: page ${i + 1} must not be hint-only (got ${text.slice(0, 160)})`,
    );
  }
}

/**
 * Owner U15 failure mode: on a forced 2-page CL-single sheet the Gesamttabelle
 * must never occupy a nearly-empty middle page alone. Multi-field CL can still
 * spill standings across intermediate pages within the matrix max.
 */
function assertNoStandingsOnlyPage(pageTexts, caseId, { enforce }) {
  if (!enforce) return;
  for (let i = 0; i < pageTexts.length; i++) {
    const text = pageTexts[i] ?? "";
    const hasStandingsHeading =
      text.includes("Gesamttabelle") ||
      (text.includes("Pkt") && text.includes("Diff") && text.includes("Mannschaft"));
    if (!hasStandingsHeading) continue;
    const hasSiblingContent =
      text.includes("Teilnehmer") ||
      text.includes("Präsentiert") ||
      text.includes("Feld 1") ||
      text.includes("Endrunden") ||
      text.includes("Viertelfinale") ||
      text.includes("Halbfinale") ||
      text.includes("Partner") ||
      text.includes("Qualifikations");
    assert.ok(
      hasSiblingContent,
      `${caseId}: page ${i + 1} must not be standings-only (Owner U15 failure)`,
    );
  }
}

async function main() {
  await mkdir(OUT_PDF, { recursive: true });
  await mkdir(OUT_PAGES, { recursive: true });

  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
  });
  const results = [];

  for (const entry of CASES) {
    const built = renderCase(entry);
    const page = await browser.newPage();
    await page.setContent(built.html, { waitUntil: "load" });
    const pdfPath = join(OUT_PDF, `${entry.id}.pdf`);
    const pdfBuffer = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
    });
    await writeFile(pdfPath, pdfBuffer);
    await page.close();

    // Prefer pdf.js page count; binary /Type /Page can over-count in some Chromium builds.
    const pageTexts = await renderPdfPages(browser, pdfPath, entry.id);
    const pages = pageTexts.length;
    const binaryPages = countPdfPages(pdfBuffer);
    console.log(`${entry.id}: pdf.js=${pages} binary=${binaryPages}`);
    assert.ok(
      pages >= entry.expectPages.min && pages <= entry.expectPages.max,
      `${entry.id}: pages ${pages} not in ${entry.expectPages.min}-${entry.expectPages.max}`,
    );
    if (entry.critical) {
      assert.equal(
        pages,
        entry.expectPages.min,
        `${entry.id} must be exactly ${entry.expectPages.min} pages`,
      );
      const page1 = pageTexts[0] ?? "";
      const page2 = pageTexts[1] ?? "";
      const page3 = pageTexts[2] ?? "";
      if (entry.id === "cl-11-1-top8-u15") {
        // Owner FAIL was schedule | Gesamttabelle alone | KO. Secondary opens at
        // standings so table + Endrunde + partners share page 2 (exactly 2 pages).
        assert.equal(built.plan.packPrimaryPage, true, "U15 must densify league on page 1");
        assert.equal(built.plan.secondaryPageStartsAt, "standings", "U15 secondary starts at standings");
        assert.equal(built.plan.packSecondaryPage, true, "U15 must pack secondary page");
        assert.ok(
          page1.includes("Spielplan") || page1.includes("Mannschaft 01") || page1.includes("Anstoß"),
          "U15 page 1 must include league schedule",
        );
        assert.ok(
          !page1.includes("Gesamttabelle"),
          "U15 page 1 must not orphan/start Gesamttabelle when secondary@standings",
        );
        assert.ok(
          page2.includes("Gesamttabelle") || page2.includes("Pkt"),
          "U15 page 2 must include standings",
        );
        assert.ok(
          page2.includes("Endrunden") || page2.includes("Viertelfinale") || page2.includes("Finale"),
          "U15 page 2 must include knockout",
        );
        assert.ok(page2.includes("Partner") || page2.includes("Soccer-Teck"), "U15 page 2 must include partners");
      } else if (entry.id === "classic-u8-10-1-ko4") {
        assert.equal(built.plan.packPrimaryPage, false, "classic U8 must not use CL primary pack");
        assert.equal(built.plan.packSecondaryPage, true, "classic U8 must pack secondary page");
        assert.equal(built.plan.secondaryPageStartsAt, "standings", "classic U8 secondary starts at standings");
        assert.ok(
          page1.includes("Spielplan") || page1.includes("Mannschaft 01"),
          "U8 page 1 must include participants/schedule",
        );
        assert.ok(!page1.includes("Endrunden"), "U8 page 1 must not include Endrunde");
        assert.ok(
          (page2.includes("Gruppe A") || page2.includes("Tabellen") || page2.includes("Pkt")) &&
            (page2.includes("Endrunden") || page2.includes("Halbfinale") || page2.includes("Finale")),
          "U8 page 2 must include standings + knockout",
        );
        assert.ok(page2.includes("Partner") || page2.includes("Soccer-Teck"), "U8 page 2 must include partners");
      } else if (entry.id === "cl-18-3-x5-top16") {
        assert.equal(built.plan.tertiaryBracketPage, true, "U13 Top16 must use tertiary bracket page");
        assert.equal(built.plan.secondaryPageStartsAt, "standings", "U13 secondary starts at standings");
        assert.ok(
          page1.includes("Spielplan") || page1.includes("Mannschaft 01") || page1.includes("Anstoß"),
          "U13 page 1 must include league schedule",
        );
        assert.ok(page1.includes("#45"), "U13 page 1 must include league match #45");
        assert.ok(!page2.includes("#45"), "U13 page 2 must not spill leftover league matches");
        assert.ok(
          !page1.includes("Gesamttabelle"),
          "U13 page 1 must not start Gesamttabelle",
        );
        assert.ok(
          page2.includes("Gesamttabelle") || page2.includes("Pkt"),
          "U13 page 2 must include standings",
        );
        assert.ok(
          page2.includes("Endrunden") || page2.includes("Achtelfinale"),
          "U13 page 2 must include Endrunde schedule",
        );
        assert.ok(
          !page2.includes("Partner") && !page2.includes("Soccer-Teck"),
          "U13 page 2 must not isolate partners",
        );
        assert.ok(
          page3.includes("K.-o.") || page3.includes("Achtelfinale") || page3.includes("Finale"),
          "U13 page 3 must include KO bracket",
        );
        assert.ok(page3.includes("Partner") || page3.includes("Soccer-Teck"), "U13 page 3 must include partners");
      }
    }
    assertNoHintOnlyPage(pageTexts, entry.id);
    assertNoStandingsOnlyPage(pageTexts, entry.id, {
      enforce: entry.layout === "cl-single" && entry.expectPages.max === 2,
    });
    if (entry.visual) {
      assertVisualModeContract(entry, pageTexts, built.plan);
    }

    // Empty-page probe: no page with fewer than ~40 visible characters of content
    for (let i = 0; i < pageTexts.length; i++) {
      assert.ok(
        (pageTexts[i] ?? "").replace(/\s+/g, "").length >= 40,
        `${entry.id}: page ${i + 1} looks empty`,
      );
    }

    results.push({
      id: entry.id,
      pages,
      expect: entry.expectPages,
      forceKo: built.forceKo,
      attachHint: built.attachHint,
      plan: built.plan,
      pdf: pdfPath,
      pass: true,
    });
    console.log(`PASS ${entry.id}: ${pages} page(s)`);
  }

  const summaryPath = join(OUT_PDF, "matrix-summary.json");
  await writeFile(summaryPath, `${JSON.stringify({ status: "PASS", results }, null, 2)}\n`);
  await browser.close();
  console.log(`Wrote ${summaryPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
