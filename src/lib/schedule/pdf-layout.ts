/**
 * CL Release 6 §5 — pure layout decisions for the central schedule PDF generator.
 *
 * No React, no DB. Decides which reference layout a tournament maps to and
 * groups matches into a shared timeline with one column per field (multi-field
 * layout). All content is derived from the actual tournament data.
 */

export type PdfLayout = "cl-single" | "cl-multi" | "groups" | "bambini";

export type PdfLayoutInput = {
  competitionFormat: "round-robin" | "groups-knockout" | "champions-league" | null;
  groupCount: number;
  fieldCount: number;
  ageGroup?: string | null;
  playFormat?: string | null;
};

const BAMBINI_AGE = /\bbambini\b|\bg-?jugend\b|\bminis?\b/i;
const BAMBINI_FORMAT = /\bbambini\b|\bkinderfestival\b|\bfunino\b|\bohne\s+(?:ergebnisse?|wertung|tabelle)\b/i;

/**
 * Map a tournament to a reference layout:
 *  - cl-single: Champions League on one field (Layout A)
 *  - cl-multi:  Champions League on multiple fields (Layout B)
 *  - groups:    classic group phase (Layout C)
 *  - bambini:   schedule-only (no tables / knockout)
 */
export function resolvePdfLayout(input: PdfLayoutInput): PdfLayout {
  if (input.competitionFormat === "champions-league") {
    return input.fieldCount > 1 ? "cl-multi" : "cl-single";
  }
  // F-Jugend is intentionally not inferred as Bambini. The schedule-only PDF
  // is selected only by an explicit Bambini/G-Jugend age group or a configured
  // no-results play format.
  if (
    (input.ageGroup && BAMBINI_AGE.test(input.ageGroup)) ||
    (input.playFormat && BAMBINI_FORMAT.test(input.playFormat))
  ) {
    return "bambini";
  }
  return "groups";
}

export function pdfLayoutShowsStandings(layout: PdfLayout): boolean {
  return layout !== "bambini";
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
 * Release 7.1.1 — height/content-based PDF pagination plan.
 *
 * Print engines only see CSS breaks; this planner decides *which* keep-together
 * and page-break classes to apply so related blocks never leave nearly-empty
 * pages (e.g. a qualification hint stranded alone between league table and KO).
 */
export type PdfPaginationPlan = {
  forceKnockoutPage: boolean;
  /** When true, CL qualification hint travels with the KO block (never alone). */
  attachQualificationHintToKnockout: boolean;
  densityClass: "pdf-density-roomy" | "pdf-density-normal" | "pdf-density-compact";
  /**
   * When true, pack header + participants + league schedule + standings onto the
   * primary page tightly enough that `keepStandingsTogether` cannot orphan the
   * Gesamttabelle onto its own nearly-empty sheet (Owner U15 failure mode).
   */
  packPrimaryPage: boolean;
  keepStandingsTogether: boolean;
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
  // Classic landscape packs denser; only force a KO page when the group phase is
  // large enough that the table+schedule already fill ~one sheet.
  const classicNeedsSplit =
    input.layout === "groups" && input.leagueMatchCount >= 16 && hasKo;

  const forceKnockoutPage =
    hasKo &&
    (mediumSingleColumnFillsPage || longLeague || multiFieldNeedsSplit || classicNeedsSplit);

  // Critical anti-orphan rule: if KO starts a fresh page, the CL qualification
  // hint must not remain as a trailing standings orphan — attach it to KO.
  const attachQualificationHintToKnockout =
    isCl && hasKo && forceKnockoutPage && input.hasStandings;

  let densityClass: PdfPaginationPlan["densityClass"] = "pdf-density-normal";
  if (input.layout === "bambini" || (!hasKo && input.leagueMatchCount <= 14)) {
    densityClass = "pdf-density-roomy";
  } else if (
    (input.layout === "cl-single" && input.leagueMatchCount >= 18 && input.leagueMatchCount <= 36) ||
    longLeague ||
    (input.layout === "cl-multi" && input.leagueMatchCount >= 40)
  ) {
    densityClass = "pdf-density-compact";
  }

  // Owner U15 (11 teams / 22 league / Top 8): participants.length > 10 skipped the
  // older "pdf-small-tournament" density gate, so league rows stayed tall, the
  // keep-together standings table no longer fit under the schedule, and Chromium
  // pushed Gesamttabelle alone onto page 2 (page 3 = KO). Pack whenever we force
  // a KO page on a single-field CL sheet in the 2-page matrix band.
  const packPrimaryPage =
    forceKnockoutPage &&
    input.layout === "cl-single" &&
    input.hasStandings &&
    input.leagueMatchCount >= 14 &&
    input.leagueMatchCount <= 36;

  // Matrix bands (Release 7.1.1 mandatory page-count targets).
  let expectedMinPages = 1;
  let expectedMaxPages = 1;
  if (input.layout === "bambini") {
    expectedMinPages = 1;
    expectedMaxPages = 1;
  } else if (input.layout === "groups") {
    expectedMinPages = hasKo ? 2 : 1;
    expectedMaxPages = hasKo ? 2 : 1;
  } else if (input.layout === "cl-single") {
    if (input.leagueMatchCount <= 24 && input.knockoutMatchCount <= 8) {
      expectedMinPages = 2;
      expectedMaxPages = 2;
    } else if (input.leagueMatchCount <= 40) {
      expectedMinPages = 2;
      expectedMaxPages = 3;
    } else {
      expectedMinPages = 2;
      expectedMaxPages = 4;
    }
  } else {
    // cl-multi — matrix: 16/2 Top8 ≤3; 18/3×5 Top16 ≤3; 18/3×8 Top16 ≤4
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
    attachQualificationHintToKnockout,
    densityClass,
    packPrimaryPage,
    keepStandingsTogether:
      input.layout === "cl-single" || input.participantCount <= 10 || input.layout === "bambini",
    expectedMinPages,
    expectedMaxPages,
  };
}
