import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  assignGameNumbers,
  groupMatchesByTimeslot,
  pdfLayoutShowsStandings,
  planPdfPagination,
  resolvePdfLayout,
} from "../../src/lib/schedule/pdf-layout.ts";

test("layout maps from the actual tournament data", () => {
  assert.equal(resolvePdfLayout({ competitionFormat: "champions-league", groupCount: 1, fieldCount: 1 }), "cl-single");
  assert.equal(resolvePdfLayout({ competitionFormat: "champions-league", groupCount: 1, fieldCount: 3 }), "cl-multi");
  assert.equal(resolvePdfLayout({ competitionFormat: "groups-knockout", groupCount: 2, fieldCount: 2 }), "groups");
  assert.equal(
    resolvePdfLayout({ competitionFormat: "round-robin", groupCount: 0, fieldCount: 1, ageGroup: "U12" }),
    "round-robin",
    "round-robin is a first-class PDF strategy",
  );
  assert.equal(resolvePdfLayout({ competitionFormat: null, groupCount: 0, fieldCount: 1 }), "round-robin");
  assert.equal(resolvePdfLayout({ competitionFormat: null, groupCount: 2, fieldCount: 1 }), "groups");
  assert.equal(
    resolvePdfLayout({ competitionFormat: "round-robin", groupCount: 0, fieldCount: 1, ageGroup: "Bambini" }),
    "bambini",
  );
  assert.equal(
    resolvePdfLayout({ competitionFormat: "round-robin", groupCount: 1, fieldCount: 1, ageGroup: "F-Jugend" }),
    "round-robin",
    "F-Jugend is not implicitly Bambini",
  );
  assert.equal(
    resolvePdfLayout({ competitionFormat: "round-robin", groupCount: 1, fieldCount: 1, ageGroup: "F-Jugend", playFormat: "Kinderfestival ohne Ergebnisse" }),
    "bambini",
    "an explicit no-results format selects Bambini layout",
  );
  assert.equal(pdfLayoutShowsStandings("bambini"), false);
  assert.equal(pdfLayoutShowsStandings("round-robin"), true);
  assert.equal(pdfLayoutShowsStandings("cl-multi"), true);
});

test("multi-field timeline never drops conflicts or missing field assignments", () => {
  const matches = [
    { key: "m1", scheduledAt: "2026-12-27T09:00:00Z", fieldId: "f1", sortOrder: 0 },
    { key: "m2", scheduledAt: "2026-12-27T09:00:00Z", fieldId: "f1", sortOrder: 1 },
    { key: "m3", scheduledAt: "2026-12-27T09:00:00Z", fieldId: null, sortOrder: 2 },
    { key: "m4", scheduledAt: null, fieldId: null, sortOrder: 3 },
  ];
  const rows = groupMatchesByTimeslot(matches, ["f1", "f2"]);
  const rendered = rows.flatMap((row) => row.cells.map((cell) => cell.match?.key).filter(Boolean));
  assert.deepEqual(rendered.sort(), ["m1", "m2", "m3", "m4"]);
});

test("multi-field timeline groups by kickoff with one cell per field", () => {
  const fields = ["f1", "f2"];
  const matches = [
    { key: "m1", scheduledAt: "2026-12-27T09:00:00Z", fieldId: "f1", sortOrder: 0 },
    { key: "m2", scheduledAt: "2026-12-27T09:00:00Z", fieldId: "f2", sortOrder: 1 },
    { key: "m3", scheduledAt: "2026-12-27T09:20:00Z", fieldId: "f1", sortOrder: 2 },
  ];
  const rows = groupMatchesByTimeslot(matches, fields);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].scheduledAt, "2026-12-27T09:00:00Z");
  assert.equal(rows[0].cells[0].match?.key, "m1");
  assert.equal(rows[0].cells[1].match?.key, "m2");
  assert.equal(rows[1].cells[0].match?.key, "m3");
  assert.equal(rows[1].cells[1].match, null);
});

test("game numbers are 1-based in schedule order", () => {
  const matches = [
    { key: "b", scheduledAt: "2026-12-27T09:20:00Z", fieldId: "f1", sortOrder: 2 },
    { key: "a", scheduledAt: "2026-12-27T09:00:00Z", fieldId: "f1", sortOrder: 0 },
  ];
  const numbers = assignGameNumbers(matches);
  assert.equal(numbers.get("a"), 1);
  assert.equal(numbers.get("b"), 2);
});

test("U15 CL 11/1 Top8 pagination plan is exactly two pages without orphan table", () => {
  // 11 teams, 1 field, 22 league + 8 KO (QF×4 + SF×2 + Final + P3)
  // Owner FAIL was schedule | Gesamttabelle alone | KO. Secondary opens at
  // standings so table + Endrunde + KO share page 2.
  const plan = planPdfPagination({
    layout: "cl-single",
    participantCount: 11,
    leagueMatchCount: 22,
    knockoutMatchCount: 8,
    fieldCount: 1,
    hasStandings: true,
  });
  assert.equal(plan.forceKnockoutPage, true);
  assert.equal(plan.secondaryPageStartsAt, "standings");
  assert.equal(plan.attachQualificationHintToKnockout, false);
  assert.equal(plan.packPrimaryPage, true, "11-team CL still densifies the league on page 1");
  assert.equal(plan.packSecondaryPage, true);
  assert.equal(plan.expectedMinPages, 2);
  assert.equal(plan.expectedMaxPages, 2);
  assert.equal(plan.densityClass, "pdf-density-compact");
});

test("U8 classic groups pagination opens secondary page at standings with KO", () => {
  const plan = planPdfPagination({
    layout: "groups",
    participantCount: 10,
    leagueMatchCount: 20,
    knockoutMatchCount: 4,
    fieldCount: 1,
    hasStandings: true,
  });
  assert.equal(plan.forceKnockoutPage, true);
  assert.equal(plan.secondaryPageStartsAt, "standings");
  assert.equal(plan.packPrimaryPage, false, "classic must not use CL primary pack");
  assert.equal(plan.packSecondaryPage, true);
  assert.equal(plan.standingsMultiColumn, true);
  assert.equal(plan.densityClass, "pdf-density-compact");
  assert.equal(plan.expectedMinPages, 2);
  assert.equal(plan.expectedMaxPages, 2);
});

test("U13 CL 18/3 ×5 Top16 uses tertiary bracket page (exactly 3)", () => {
  const plan = planPdfPagination({
    layout: "cl-multi",
    participantCount: 18,
    leagueMatchCount: 45,
    knockoutMatchCount: 16,
    fieldCount: 3,
    hasStandings: true,
  });
  assert.equal(plan.forceKnockoutPage, true);
  assert.equal(plan.secondaryPageStartsAt, "standings");
  assert.equal(plan.attachQualificationHintToKnockout, false);
  assert.equal(plan.packPrimaryPage, true);
  assert.equal(plan.packSecondaryPage, true);
  assert.equal(plan.tertiaryBracketPage, true);
  assert.equal(plan.expectedMinPages, 3);
  assert.equal(plan.expectedMaxPages, 3);
  assert.equal(plan.densityClass, "pdf-density-compact");
});

test("page-count matrix bands cover mandatory Release 7.1.1 reference cases", () => {
  const cases = [
    { name: "Bambini", input: { layout: "bambini", participantCount: 8, leagueMatchCount: 12, knockoutMatchCount: 0, fieldCount: 1, hasStandings: false }, min: 1, max: 1, forceKo: false, attach: false, secondary: null, tertiary: false },
    { name: "Classic 2 groups", input: { layout: "groups", participantCount: 8, leagueMatchCount: 12, knockoutMatchCount: 4, fieldCount: 2, hasStandings: true }, min: 2, max: 2, forceKo: true, attach: false, secondary: "standings", tertiary: false },
    { name: "U8 classic 10/20/4", input: { layout: "groups", participantCount: 10, leagueMatchCount: 20, knockoutMatchCount: 4, fieldCount: 1, hasStandings: true }, min: 2, max: 2, forceKo: true, attach: false, secondary: "standings", tertiary: false },
    { name: "CL 10/1 Top4", input: { layout: "cl-single", participantCount: 10, leagueMatchCount: 20, knockoutMatchCount: 4, fieldCount: 1, hasStandings: true }, min: 2, max: 2, forceKo: true, attach: true, secondary: "knockout", tertiary: false },
    { name: "CL 10/1 Top8", input: { layout: "cl-single", participantCount: 10, leagueMatchCount: 20, knockoutMatchCount: 8, fieldCount: 1, hasStandings: true }, min: 2, max: 2, forceKo: true, attach: true, secondary: "knockout", tertiary: false },
    { name: "CL 11/1 Top8 U15", input: { layout: "cl-single", participantCount: 11, leagueMatchCount: 22, knockoutMatchCount: 8, fieldCount: 1, hasStandings: true }, min: 2, max: 2, forceKo: true, attach: false, secondary: "standings", tertiary: false },
    { name: "Round-robin medium", input: { layout: "round-robin", participantCount: 12, leagueMatchCount: 28, knockoutMatchCount: 0, fieldCount: 1, hasStandings: true }, min: 2, max: 2, forceKo: false, attach: false, secondary: "standings", tertiary: false },
    { name: "Round-robin large", input: { layout: "round-robin", participantCount: 16, leagueMatchCount: 66, knockoutMatchCount: 0, fieldCount: 1, hasStandings: true }, min: 2, max: 3, forceKo: false, attach: false, secondary: "standings", tertiary: false },
    { name: "CL 16/2 Top8", input: { layout: "cl-multi", participantCount: 16, leagueMatchCount: 64, knockoutMatchCount: 8, fieldCount: 2, hasStandings: true }, min: 3, max: 3, forceKo: true, attach: true, secondary: "knockout", tertiary: false },
    { name: "CL 18/3 ×5 Top16", input: { layout: "cl-multi", participantCount: 18, leagueMatchCount: 45, knockoutMatchCount: 16, fieldCount: 3, hasStandings: true }, min: 3, max: 3, forceKo: true, attach: false, secondary: "standings", tertiary: true },
    { name: "CL 18/3 ×8 Top16", input: { layout: "cl-multi", participantCount: 18, leagueMatchCount: 72, knockoutMatchCount: 16, fieldCount: 3, hasStandings: true }, min: 3, max: 4, forceKo: true, attach: false, secondary: "standings", tertiary: true },
  ];
  for (const entry of cases) {
    const plan = planPdfPagination(entry.input);
    assert.equal(plan.forceKnockoutPage, entry.forceKo, `${entry.name}: forceKnockoutPage`);
    assert.equal(plan.attachQualificationHintToKnockout, entry.attach, `${entry.name}: attach hint`);
    assert.equal(plan.secondaryPageStartsAt, entry.secondary, `${entry.name}: secondaryPageStartsAt`);
    assert.equal(plan.tertiaryBracketPage, entry.tertiary, `${entry.name}: tertiaryBracketPage`);
    assert.equal(plan.expectedMinPages, entry.min, `${entry.name}: exact min pages`);
    assert.equal(plan.expectedMaxPages, entry.max, `${entry.name}: exact max pages`);
  }
});

test("print stylesheet renders exactly one page counter with total pages", () => {
  const documentSource = readFileSync(
    new URL("../../src/components/admin/SchedulePdfDocument.tsx", import.meta.url),
    "utf8",
  );
  const artifactSource = readFileSync(
    new URL("../../e2e/release6-pdf.spec.ts", import.meta.url),
    "utf8",
  );

  assert.match(documentSource, /content:\s*"Seite "\s*counter\(page\)\s*" \/ "\s*counter\(pages\)/);
  assert.match(documentSource, /size: A4 \$\{pageOrientation\}/);
  assert.match(documentSource, /\.pdf-preview-shell \{ max-width: none !important/);
  assert.match(documentSource, /\.pdf-root thead \{ display: table-header-group/);
  assert.match(documentSource, /\.pdf-small-tournament:not\(\.pdf-secondary-at-standings\) \.pdf-knockout-section \{ break-before: page/);
  assert.match(documentSource, /\.pdf-long-league:not\(\.pdf-secondary-at-standings\) \.pdf-knockout-section \{ break-before: page/);
  assert.match(documentSource, /\.pdf-secondary-at-standings \.pdf-standings-section \{ break-before: page/);
  assert.match(documentSource, /\.pdf-secondary-at-knockout \.pdf-knockout-section \{ break-before: page/);
  assert.match(documentSource, /\.pdf-keep-standings \.pdf-standings-table \{ break-inside: avoid/);
  assert.match(documentSource, /pdf-pack-primary-page/);
  assert.match(documentSource, /packPrimaryPage/);
  assert.match(documentSource, /pdf-tertiary-bracket/);
  assert.match(documentSource, /tertiaryBracketPage/);
  assert.match(documentSource, /pdf-standings-multi-column/);
  assert.match(documentSource, /pdf-partners-row/);
  assert.match(documentSource, /gridTemplateColumns: `repeat\(\$\{partnerColumns\}/);
  assert.match(documentSource, /pdf-timeline-result/);
  assert.match(documentSource, /standingsFinalized/);
  assert.match(documentSource, /\.pdf-small-tournament \.pdf-knockout-schedule, \.pdf-bracket-block \{ break-inside: avoid/);
  assert.match(documentSource, /\.pdf-root:not\(\.pdf-small-tournament\):not\(\.pdf-long-league\) \.pdf-knockout-schedule td/);
  assert.match(documentSource, /singleColumnMatches\.length > 60 \? "pdf-long-league"/);
  assert.match(documentSource, /pdf-qualification-hint/);
  assert.match(documentSource, /attachHintToKnockout/);
  assert.match(documentSource, /planPdfPagination/);
  assert.doesNotMatch(documentSource, /\.pdf-standings-section[^\n]+break-inside: avoid/);
  assert.match(documentSource, /className="pdf-bracket-placement"/);
  assert.match(documentSource, /pdf-bracket-size-medium/);
  assert.match(documentSource, /pdf-final-placements-grid/);
  assert.match(documentSource, /Turniersieger/);
  assert.match(documentSource, /\.pdf-document-footer \{ display: none !important/);
  assert.match(documentSource, /\.pdf-live-qr svg \{ display: block; width: 64px !important; height: 64px !important/);
  assert.match(documentSource, /className="pdf-club-logo"/);
  assert.doesNotMatch(documentSource, /\.pdf-document-header img \{ width: 42px/);
  assert.doesNotMatch(artifactSource, /displayHeaderFooter|footerTemplate/);
});

test("stored Top-16 matches retain their round when read from PostgreSQL", () => {
  const querySource = readFileSync(
    new URL("../../src/lib/db/schedule-queries.ts", import.meta.url),
    "utf8",
  );
  assert.match(querySource, /value === "round-of-16"/);
});

test("A4 and A3 poster QR SVGs are constrained to their printable frame", () => {
  const posterSource = readFileSync(
    new URL("../../src/app/live/[publicId]/poster/[format]/page.tsx", import.meta.url),
    "utf8",
  );

  assert.match(posterSource, /\.poster-qr svg \{ display: block; width: 100%; height: auto; \}/);
  assert.match(posterSource, /data-testid="poster-qr-code"/);
  assert.match(posterSource, /poster-qr min-w-0 overflow-hidden/);
  assert.match(posterSource, /data-testid="poster-scan-guide"/);
  assert.match(posterSource, /Ein QR-Code für den ganzen Turniertag/);
  assert.doesNotMatch(posterSource, /Die nächsten Begegnungen/);
  assert.match(posterSource, /width: isA3 \? "297mm" : "210mm"/);
  assert.match(posterSource, /height: isA3 \? "420mm" : "297mm"/);
});
