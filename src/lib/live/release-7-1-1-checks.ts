/**
 * Release 7.1.1 contract checks — public clock reuse, progress categories,
 * sponsor/PDF polish source contracts. Pure + filesystem reads only.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  computeMatchCountdown,
  formatCountdown,
} from "@/lib/control/match-countdown";
import { progressFromMatchStatuses } from "@/lib/live/tournament-progress";

function read(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

export function runRelease711Checks() {
  const T0 = Date.parse("2026-06-01T10:00:00.000Z");
  const at = (mins: number) => new Date(T0 + mins * 60_000).toISOString();

  // --- Countdown still authoritative; public overtime display differs in UI.
  const running = computeMatchCountdown(
    { actualStartedAt: at(0), durationMinutes: 10, pauseTotalSeconds: 0, pausedAt: null },
    T0 + 3 * 60_000,
  );
  assert.equal(running.state, "running");
  assert.equal(running.remainingSeconds, 7 * 60);
  assert.equal(formatCountdown(running), "07:00");

  const paused = computeMatchCountdown(
    {
      actualStartedAt: at(0),
      durationMinutes: 10,
      pauseTotalSeconds: 0,
      pausedAt: at(3),
    },
    T0 + 5 * 60_000,
  );
  assert.equal(paused.state, "paused");
  assert.equal(paused.remainingSeconds, 7 * 60);

  const overtime = computeMatchCountdown(
    { actualStartedAt: at(0), durationMinutes: 10, pauseTotalSeconds: 0, pausedAt: null },
    T0 + 12 * 60_000,
  );
  assert.equal(overtime.state, "overtime");
  assert.equal(overtime.remainingSeconds, 0);
  assert.equal(formatCountdown(overtime), "+02:00");

  // --- Progress categories sum to total.
  const progress = progressFromMatchStatuses([
    { status: "completed" },
    { status: "completed" },
    { status: "live", pausedAt: null },
    { status: "live", pausedAt: at(1) },
    { status: "scheduled" },
    { status: "scheduled" },
    { status: "cancelled" },
  ]);
  assert.equal(progress.total, 6);
  assert.equal(progress.completed, 2);
  assert.equal(progress.live, 1);
  assert.equal(progress.paused, 1);
  assert.equal(progress.pending, 2);
  assert.equal(
    progress.completed + progress.live + progress.paused + progress.pending,
    progress.total,
  );
  assert.equal(progress.percent, 33);

  // --- Source contracts: reuse, no second clock, public overtime copy.
  const clockUi = read("src/components/live/LiveMatchClock.tsx");
  const card = read("src/components/live/LiveMatchCard.tsx");
  const liveView = read("src/components/live/LivePageView.tsx");
  const progressUi = read("src/components/live/LiveTournamentProgress.tsx");
  const sponsors = read("src/components/sponsors/TournamentSponsorSection.tsx");
  const pdf = read("src/components/admin/SchedulePdfDocument.tsx");
  const sticky = read("src/components/live/LiveStickyNav.tsx");
  const flash = read("src/components/live/LiveScoreFlash.tsx");

  assert.ok(clockUi.includes("computeMatchCountdown"), "public clock reuses countdown helper");
  assert.ok(clockUi.includes("serverClockOffsetMs"), "public clock corrects skew");
  assert.ok(clockUi.includes("Spielende ausstehend"), "public overtime copy");
  assert.ok(clockUi.includes("00:00"), "public overtime shows 00:00");
  assert.ok(
    !/autoFinish|status:\s*"completed"|\.update\(|rpc\(/i.test(clockUi),
    "clock has no finish/write wiring",
  );
  assert.ok(clockUi.includes("setInterval"), "local tick");
  assert.ok(card.includes("LiveMatchClock"), "cards mount public clock");
  assert.ok(card.includes("LiveScoreFlash"), "score flash wired");
  assert.ok(
    card.includes('data-live-match-grid="stack-vertical"') &&
      card.includes('data-live-match-grid="row-vs"') &&
      card.includes('data-live-match-grid="row-score"') &&
      card.includes("@container"),
    "cards use explicit stack-vertical / row-vs / row-score layouts",
  );
  assert.ok(card.includes("w-full min-w-0 max-w-full"), "cards constrain width");
  assert.ok(!card.includes("sm:hidden"), "no dual mobile/desktop card layouts");
  const knockout = read("src/components/tournaments/KnockoutBracket.tsx");
  assert.ok(
    knockout.includes("width: 100%; max-width: 100%; min-width: 0"),
    "KO wrap keeps page width; scroll stays inside column",
  );
  assert.ok(liveView.includes("serverNowIso"), "live page supplies server now");
  assert.ok(liveView.includes("buildTimePredictionModel"), "live reuses forecast engine");
  assert.ok(
    liveView.includes("allowForecastOverlay"),
    "live gates Prognose overlay until live/completed play",
  );
  assert.ok(
    !liveView.includes("predicted_kickoff_at:") && !liveView.includes(".update("),
    "live page does not mutate kickoffs",
  );
  assert.ok(progressUi.includes("progress.paused"), "progress shows paused");
  assert.ok(progressUi.includes("progress.pending"), "progress shows pending");
  assert.ok(progressUi.includes("bg-emerald-600"), "segmented completed");
  assert.ok(progressUi.includes("bg-brand-yellow"), "segmented live");
  assert.ok(progressUi.includes("bg-amber-400"), "segmented paused");
  assert.ok(sponsors.includes("Präsentiert von"), "generic presenter label");
  assert.ok(!/KSK|Kreissparkasse/i.test(sponsors), "no hard-coded KSK");
  assert.ok(
    sponsors.includes("partnerLogoWellClassName"),
    "sponsor logos use scoped logo well (not global CSS)",
  );
  assert.ok(sponsors.includes("max-w-[380px]"), "live header main sponsor ~380 wide");
  assert.ok(sponsors.includes("h-[6rem]") || sponsors.includes("h-[6.15rem]"), "live header main sponsor ~125 tall");
  assert.ok(sponsors.includes('data-sponsor-target={compact ? "380x125"'), "live header target marked");
  assert.ok(sponsors.includes("p-1") && sponsors.includes("leading-none"), "compact card minimizes padding");
  assert.ok(pdf.includes("width={82}"), "PDF club logo +40–50%");
  assert.ok(pdf.includes("pdf-partners-row") && pdf.includes("partnerColumns"), "PDF partners use even width grid");
  assert.ok(pdf.includes('height: partnerCount <= 4 ? "58px"') || pdf.includes('height: 58px'), "PDF partners enlarged (~58px)");
  assert.ok(pdf.includes('width: "245px"') && pdf.includes('height: "94px"'), "PDF main sponsor +40–50%");
  assert.ok(pdf.includes("width: 26px"), "PDF score boxes enlarged");
  assert.ok(pdf.includes("planPdfPagination"), "PDF uses shared pagination planner");
  assert.ok(pdf.includes("pdf-pack-primary-page"), "primary-page pack class prevents orphan standings");
  assert.ok(pdf.includes("packPrimaryPage"), "pagination plan exposes packPrimaryPage");
  assert.ok(pdf.includes("pdf-qualification-hint"), "qualification hint has keep-together class");
  assert.ok(pdf.includes("attachHintToKnockout"), "hint attaches to KO when page-break would orphan it");
  assert.ok(pdf.includes("pdf-force-knockout-page"), "forced KO page class retained");
  assert.ok(pdf.includes("pdf-secondary-at-standings"), "classic secondary page can start at standings");
  assert.ok(pdf.includes("pdf-standings-multi-column"), "classic multi-group standings grid class");
  assert.ok(pdf.includes("pdf-pack-secondary-page"), "classic secondary pack class keeps tables+KO together");
  assert.ok(pdf.includes("packSecondaryPage"), "pagination plan exposes packSecondaryPage");
  assert.ok(pdf.includes("pdf-tertiary-bracket"), "large CL Top16 tertiary bracket class");
  assert.ok(pdf.includes("tertiaryBracketPage"), "document wires tertiaryBracketPage");
  const pdfPlan = read("src/lib/schedule/pdf-layout.ts");
  assert.ok(pdfPlan.includes("secondaryPageStartsAt"), "pagination plan exposes secondaryPageStartsAt");
  assert.ok(pdfPlan.includes("packSecondaryPage"), "layout planner exposes packSecondaryPage");
  assert.ok(pdfPlan.includes("tertiaryBracketPage"), "layout planner exposes tertiaryBracketPage");
  assert.ok(pdfPlan.includes("largeClTop16"), "U13 Top16 pagination band is explicit");
  assert.ok(sticky.includes("min-h-11"), "sticky nav 44px touch");
  assert.ok(sticky.includes("safe-area-inset-top"), "sticky safe area");
  assert.ok(flash.includes("prefers-reduced-motion"), "score flash respects reduced motion");
  assert.ok(flash.includes("800"), "flash duration in 600–1000ms");

  // KO schedule integrity: Final vs third-place order documented in PDF draft helper.
  const draftPdf = read("src/lib/schedule/draft-schedule-pdf.ts");
  assert.ok(draftPdf.includes('"final"'), "draft PDF has final");
  assert.ok(draftPdf.includes("third-place"), "draft PDF has P3");
  // Chronological list: final typically before third in generation order — document only.
  const finalIdx = draftPdf.indexOf('bracketRow("final"');
  const thirdIdx = draftPdf.indexOf('bracketRow("third"');
  assert.ok(finalIdx > 0 && thirdIdx > finalIdx, "draft generation emits Final before P3");

  return "ok";
}
