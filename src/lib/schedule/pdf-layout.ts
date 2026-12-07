/**
 * Release 7.1.1 Hotfix — pure layout decisions for the central schedule PDF.
 *
 * No React, no DB. Decides which mode strategy a tournament maps to and
 * groups matches into a shared timeline with one column per field (multi-field
 * layout). All content is derived from the actual tournament data — never from
 * age class, tournament id, or hard-coded club/sponsor names.
 */

export type PdfLayout =
  | "bambini"
  | "round-robin"
  | "groups"
  | "cl-single"
  | "cl-multi";

export type PdfLayoutInput = {
  competitionFormat: "round-robin" | "groups-knockout" | "champions-league" | "bambini" | null;
  groupCount: number;
  fieldCount: number;
  ageGroup?: string | null;
  playFormat?: string | null;
};

const BAMBINI_AGE = /\bbambini\b|\bg-?jugend\b|\bminis?\b/i;
const BAMBINI_FORMAT = /\bbambini\b|\bkinderfestival\b|\bfunino\b|\bohne\s+(?:ergebnisse?|wertung|tabelle)\b/i;

/**
 * Map a tournament to a mode-owned PDF layout strategy:
 *  - bambini:     schedule-only (no tables / knockout)
 *  - round-robin: full league + Gesamttabelle (no KO)
 *  - groups:      classic group phase + KO
 *  - cl-single:   Champions League on one field
 *  - cl-multi:    Champions League on multiple fields
 */
export function resolvePdfLayout(input: PdfLayoutInput): PdfLayout {
  if (input.competitionFormat === "bambini") {
    return "bambini";
  }
  if (input.competitionFormat === "champions-league") {
    return input.fieldCount > 1 ? "cl-multi" : "cl-single";
  }
  // Legacy Bambini without stored format — explicit age/playFormat only.
  // F-Jugend is intentionally not inferred as Bambini.
  if (
    (input.ageGroup && BAMBINI_AGE.test(input.ageGroup)) ||
    (input.playFormat && BAMBINI_FORMAT.test(input.playFormat))
  ) {
    return "bambini";
  }
  if (input.competitionFormat === "round-robin") {
    return "round-robin";
  }
  if (input.competitionFormat === "groups-knockout") {
    return "groups";
  }
  // Legacy null format: infer from group topology, never from age class.
  return input.groupCount > 0 ? "groups" : "round-robin";
}

export function pdfLayoutShowsStandings(layout: PdfLayout): boolean {
  return layout !== "bambini";
}

export function pdfLayoutOrientation(
  layout: PdfLayout,
): "portrait" | "landscape" {
  if (layout === "cl-single" || layout === "bambini" || layout === "round-robin") {
    return "portrait";
  }
  return "landscape";
}

export type PdfTimelineMatch = {
  key: string;
  scheduledAt: string | null;
  fieldId: string | null;
  sortOrder: number;
};

export type PdfTimelineCell<T> = { fieldId: string; match: T | null };

export type PdfTimelineRow<T> = {
  /** Shared kickoff (ISO) for this row, or null for unscheduled. */
  scheduledAt: string | null;
  cells: Array<PdfTimelineCell<T>>;
};

/**
 * Group matches into timeline rows keyed by kickoff, with one cell per field —
 * the multi-field reference layout (Layout B). Unscheduled matches collapse into
 * trailing rows. Stable and deterministic.
 */
export function groupMatchesByTimeslot<T extends PdfTimelineMatch>(
  matches: readonly T[],
  fieldIds: readonly string[],
): Array<PdfTimelineRow<T>> {
  const fields = [...fieldIds];
  const fallbackFields = fields.length > 0 ? fields : ["unassigned"];
  const byKickoff = new Map<string, Array<Map<string, T>>>();

  for (const match of [...matches].sort((a, b) => a.sortOrder - b.sortOrder)) {
    const kickoff = match.scheduledAt ?? "~unscheduled";
    const preferredField =
      match.fieldId && fallbackFields.includes(match.fieldId)
        ? match.fieldId
        : fallbackFields[0]!;
    const rows = byKickoff.get(kickoff) ?? [];
    let slot = rows.find((candidate) => !candidate.has(preferredField));
    if (!slot) {
      slot = new Map<string, T>();
      rows.push(slot);
    }
    slot.set(preferredField, match);
    byKickoff.set(kickoff, rows);
  }

  return [...byKickoff.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .flatMap(([kickoff, slots]) =>
      slots.map((slot) => ({
        scheduledAt: kickoff === "~unscheduled" ? null : kickoff,
        cells: fallbackFields.map((fieldId) => ({
          fieldId,
          match: slot.get(fieldId) ?? null,
        })),
      })),
    );
}

/** Assign stable 1-based game numbers in schedule order. */
export function assignGameNumbers<T extends PdfTimelineMatch>(
  matches: readonly T[],
): Map<string, number> {
  const ordered = [...matches].sort(
    (a, b) =>
      (a.scheduledAt ?? "~").localeCompare(b.scheduledAt ?? "~") || a.sortOrder - b.sortOrder,
  );
  const numbers = new Map<string, number>();
  ordered.forEach((match, index) => numbers.set(match.key, index + 1));
  return numbers;
}

/**
 * Height/content-based PDF pagination plan per competition-mode strategy.
 *
 * Print engines only see CSS breaks; this planner decides *which* keep-together
 * and page-break classes to apply so related blocks never leave nearly-empty
 * pages (e.g. a qualification hint stranded alone between league table and KO).
 */
export type PdfSecondaryPageStart = "standings" | "knockout" | null;

export type PdfPaginationPlan = {
  forceKnockoutPage: boolean;
  /**
   * Where the forced secondary page begins when content must split.
   * Classic groups+KO / large CL / overflow CL-single: standings (tables travel
   * with Endrunde, not alone). Compact CL pack path: knockout (standings stay
   * packed on page 1 when density allows).
   */
  secondaryPageStartsAt: PdfSecondaryPageStart;
  /** When true, CL qualification hint travels with the KO block (never alone). */
  attachQualificationHintToKnockout: boolean;
  densityClass: "pdf-density-roomy" | "pdf-density-normal" | "pdf-density-compact";
  /**
   * When true, pack header + participants + league schedule (+ standings when
   * secondary=knockout) onto the primary page tightly enough that keep-together
   * cannot orphan the Gesamttabelle onto its own nearly-empty sheet.
   */
  packPrimaryPage: boolean;
  keepStandingsTogether: boolean;
  /**
   * Landscape classic with multiple group tables: render standings in a
   * multi-column grid on the secondary page (Owner U8: A | B side-by-side).
   */
  standingsMultiColumn: boolean;
  /**
   * Compact secondary sheet (standings + Endrunde + partners) so classic
   * landscape / overflow CL-single do not spill a third nearly-empty KO page.
   */
  packSecondaryPage: boolean;
  /**
   * Large CL Top 16: keep Endrunde-Spielplan with the Gesamttabelle on the
   * secondary page, then force the KO bracket (+ partners) onto a tertiary
   * sheet so sponsors are never stranded alone (Owner U13 18×3×5 Top16).
   */
  tertiaryBracketPage: boolean;
  /** Expected page-count band for matrix regression (inclusive max). */
  expectedMaxPages: number;
  expectedMinPages: number;
};

export type PdfPaginationInput = {
  layout: PdfLayout;
  participantCount: number;
  leagueMatchCount: number;
  knockoutMatchCount: number;
  fieldCount: number;
  hasStandings: boolean;
};

export function planPdfPagination(input: PdfPaginationInput): PdfPaginationPlan {
  const hasKo = input.knockoutMatchCount > 0;
  const isCl = input.layout === "cl-single" || input.layout === "cl-multi";

  // Owner U13 (18 / 3 fields / ×5 / Top 16): page1 league, page2 table+Endrunde,
  // page3 bracket+partners. Detected by Top-16 depth + mid/large league volume.
  const largeClTop16 =
    isCl &&
    hasKo &&
    input.hasStandings &&
    input.knockoutMatchCount >= 15 &&
    input.participantCount >= 16 &&
    input.leagueMatchCount >= 36;

  // A4 portrait ~ league+table fills one page once ~14–40 single-column matches
  // are present (U15 11/1/Top8 = 22 league). Force KO onto the next page so the
  // table can finish cleanly — but only when KO content exists.
  const mediumSingleColumnFillsPage =
    input.layout === "cl-single" &&
    input.leagueMatchCount >= 14 &&
    input.leagueMatchCount <= 45;
  const longLeague = input.leagueMatchCount > 60;
  const multiFieldNeedsSplit =
    input.layout === "cl-multi" && input.leagueMatchCount >= 20 && hasKo;
  // Classic groups+KO always split: page 1 = schedule, page 2 = tables + Endrunde.
  const classicNeedsSplit = input.layout === "groups" && hasKo;
  // Round-robin with a large league may need a secondary page for the table.
  const roundRobinNeedsStandingsPage =
    input.layout === "round-robin" &&
    input.hasStandings &&
    (input.leagueMatchCount >= 28 || input.participantCount >= 12);

  const forceKnockoutPage =
    hasKo &&
    (largeClTop16 ||
      mediumSingleColumnFillsPage ||
      longLeague ||
      multiFieldNeedsSplit ||
      classicNeedsSplit);

  /*
   * Owner U15 FAIL: packPrimaryPage + secondary=knockout still orphaned the
   * Gesamttabelle alone when real logos/names exceeded the synthetic matrix.
   * For CL-single bands that already overflow the compact 10-team pack window,
   * open the secondary page at standings so table + Endrunde + KO share one
   * sheet (exactly 2 pages) instead of schedule | table | KO.
   */
  const clSingleOverflowStandingsSplit =
    input.layout === "cl-single" &&
    hasKo &&
    input.hasStandings &&
    (input.participantCount > 10 || input.leagueMatchCount > 20);

  // Critical anti-orphan rule: if KO starts a fresh page, the CL qualification
  // hint must not remain as a trailing standings orphan — attach it to KO.
  // Large Top16 / overflow CL-single keep the hint with standings on secondary.
  const attachQualificationHintToKnockout =
    isCl &&
    hasKo &&
    forceKnockoutPage &&
    input.hasStandings &&
    !largeClTop16 &&
    !clSingleOverflowStandingsSplit;

  let densityClass: PdfPaginationPlan["densityClass"] = "pdf-density-normal";
  if (
    input.layout === "bambini" ||
    (input.layout === "round-robin" && input.leagueMatchCount <= 14) ||
    (!hasKo && input.leagueMatchCount <= 14 && input.layout !== "round-robin")
  ) {
    densityClass = "pdf-density-roomy";
  } else if (
    largeClTop16 ||
    clSingleOverflowStandingsSplit ||
    (input.layout === "cl-single" && input.leagueMatchCount >= 18 && input.leagueMatchCount <= 36) ||
    longLeague ||
    (input.layout === "cl-multi" && input.leagueMatchCount >= 40) ||
    (input.layout === "groups" && hasKo && input.leagueMatchCount >= 16) ||
    (input.layout === "round-robin" && input.leagueMatchCount >= 28)
  ) {
    densityClass = "pdf-density-compact";
  }

  const packPrimaryPage =
    (forceKnockoutPage &&
      input.layout === "cl-single" &&
      input.hasStandings &&
      input.leagueMatchCount >= 14 &&
      input.leagueMatchCount <= 36) ||
    largeClTop16 ||
    (roundRobinNeedsStandingsPage && input.leagueMatchCount >= 28);

  let secondaryPageStartsAt: PdfSecondaryPageStart = null;
  if (forceKnockoutPage) {
    if (
      (input.layout === "groups" && input.hasStandings) ||
      largeClTop16 ||
      clSingleOverflowStandingsSplit
    ) {
      secondaryPageStartsAt = "standings";
    } else {
      secondaryPageStartsAt = "knockout";
    }
  } else if (roundRobinNeedsStandingsPage) {
    secondaryPageStartsAt = "standings";
  }

  const standingsMultiColumn =
    input.layout === "groups" && input.hasStandings && input.participantCount >= 8;

  const packSecondaryPage =
    secondaryPageStartsAt === "standings" &&
    (input.layout === "groups" || isCl || input.layout === "round-robin");
  const tertiaryBracketPage = largeClTop16;

  // Matrix bands — mode-owned targets (Release 7.1.1 Hotfix).
  let expectedMinPages = 1;
  let expectedMaxPages = 1;
  if (input.layout === "bambini") {
    expectedMinPages = 1;
    expectedMaxPages = input.leagueMatchCount >= 24 || input.participantCount >= 16 ? 2 : 1;
  } else if (input.layout === "round-robin") {
    if (roundRobinNeedsStandingsPage) {
      expectedMinPages = 2;
      expectedMaxPages = input.leagueMatchCount > 60 ? 3 : 2;
    } else {
      expectedMinPages = 1;
      expectedMaxPages = input.leagueMatchCount >= 20 ? 2 : 1;
    }
  } else if (input.layout === "groups") {
    expectedMinPages = hasKo ? 2 : 1;
    expectedMaxPages = hasKo ? 2 : 1;
    if (hasKo && (input.leagueMatchCount > 36 || input.participantCount > 16)) {
      expectedMaxPages = 3;
    }
  } else if (input.layout === "cl-single") {
    if (clSingleOverflowStandingsSplit) {
      expectedMinPages = 2;
      expectedMaxPages = 2;
    } else if (input.leagueMatchCount <= 24 && input.knockoutMatchCount <= 8) {
      expectedMinPages = 2;
      expectedMaxPages = 2;
    } else if (input.leagueMatchCount <= 40) {
      expectedMinPages = 2;
      expectedMaxPages = 3;
    } else {
      expectedMinPages = 2;
      expectedMaxPages = 4;
    }
  } else if (largeClTop16) {
    // Owner U13 18×3×5 Top16 = exactly 3; denser 18×3×8 Top16 ≤ 4.
    expectedMinPages = 3;
    expectedMaxPages = input.leagueMatchCount <= 50 ? 3 : 4;
  } else {
    // cl-multi — matrix: 16/2 Top8 ≤3
    if (input.leagueMatchCount <= 50) {
      expectedMinPages = 2;
      expectedMaxPages = 3;
    } else if (input.leagueMatchCount <= 64 && input.knockoutMatchCount <= 8) {
      expectedMinPages = 3;
      expectedMaxPages = 3;
    } else if (input.leagueMatchCount <= 72) {
      expectedMinPages = 3;
      expectedMaxPages = input.knockoutMatchCount >= 15 ? 4 : 3;
    } else {
      expectedMinPages = 3;
      expectedMaxPages = 4;
    }
  }

  return {
    forceKnockoutPage,
    secondaryPageStartsAt,
    attachQualificationHintToKnockout,
    densityClass,
    packPrimaryPage,
    keepStandingsTogether:
      largeClTop16 ||
      input.layout === "cl-single" ||
      input.layout === "groups" ||
      input.layout === "round-robin" ||
      input.participantCount <= 10 ||
      input.layout === "bambini",
    standingsMultiColumn,
    packSecondaryPage,
    tertiaryBracketPage,
    expectedMinPages,
    expectedMaxPages,
  };
}
