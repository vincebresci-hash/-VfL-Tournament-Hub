import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  formatUpdatedAgo,
  mapsSearchUrl,
  primaryMomentEmptyCopy,
  matchSortAsc,
  selectNextMatches,
  selectLiveMatches,
  selectOtherLiveMatches,
  selectPrimaryMatchMoment,
  selectRecentResults,
  upcomingMatchesFromLabel,
} from "@/lib/live/match-center";
import { publicTeamLabel } from "@/lib/schedule/names";
import type { TournamentMatchRecord } from "@/types/schedule";

function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

function match(
  partial: Partial<TournamentMatchRecord> & Pick<TournamentMatchRecord, "id" | "status">,
): TournamentMatchRecord {
  return {
    tournamentId: "t1",
    groupId: null,
    fieldId: null,
    homeApplicationId: "a",
    awayApplicationId: "b",
    homeExternalTeamId: null,
    awayExternalTeamId: null,
    homeScore: null,
    awayScore: null,
    scheduledAt: null,
    durationMinutes: 15,
    phase: "group",
    sortOrder: 0,
    round: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
    decidedBy: "regular",
    homePenalties: null,
    awayPenalties: null,
    externalSource: null,
    externalId: null,
    manualOverride: false,
    ...partial,
  };
}

export function runMatchCenterDesignChecks() {
  const live = match({
    id: "live-1",
    status: "live",
    scheduledAt: "2026-07-04T10:00:00.000Z",
    homeScore: 2,
    awayScore: 1,
    fieldId: "f1",
  });
  const live2 = match({
    id: "live-2",
    status: "live",
    scheduledAt: "2026-07-04T10:05:00.000Z",
    fieldId: "f2",
  });
  const next = match({
    id: "next-1",
    status: "scheduled",
    scheduledAt: "2026-07-04T10:40:00.000Z",
  });
  const next2 = match({
    id: "next-2",
    status: "scheduled",
    scheduledAt: "2026-07-04T11:00:00.000Z",
  });
  const done = match({
    id: "done-1",
    status: "completed",
    scheduledAt: "2026-07-04T09:00:00.000Z",
    homeScore: 3,
    awayScore: 0,
  });

  // A) live => primary LIVE
  const primaryLive = selectPrimaryMatchMoment([done, next, live, live2]);
  assert(primaryLive.kind === "live" && primaryLive.match?.id === "live-1", "A: primary live");

  // B) no live => next primary
  const primaryNext = selectPrimaryMatchMoment([done, next, next2]);
  assert(primaryNext.kind === "next" && primaryNext.match?.id === "next-1", "B: primary next");

  // C) completed only => none
  const primaryNone = selectPrimaryMatchMoment([done]);
  assert(primaryNone.kind === "none", "C: no primary match");

  // D) no matches
  assert(selectPrimaryMatchMoment([]).kind === "none", "D: empty matches");

  // E) other live fields + equal multi-live list
  const others = selectOtherLiveMatches([live, live2, next], "live-1");
  assert(others.length === 1 && others[0]?.id === "live-2", "E: other live");
  const allLive = selectLiveMatches([live, live2, next, done]);
  assert(
    allLive.length === 2 && allLive[0]?.id === "live-1" && allLive[1]?.id === "live-2",
    "E2: selectLiveMatches returns all live sorted, no duplicates",
  );

  // F/G labels
  assert(publicTeamLabel("VfL Kirchheim", "VfL Kirchheim") === "VfL Kirchheim", "G: no duplicate label");
  assert(
    publicTeamLabel("VfL Kirchheim", "VfL Kirchheim II") === "VfL Kirchheim II",
    "F: distinct long-ish names",
  );

  assert(selectNextMatches([live, next, next2], "next-1", 5)[0]?.id === "next-2", "next list skips primary");
  assert(selectRecentResults([done, live], 5)[0]?.id === "done-1", "recent completed");

  // Same planned time: group/liga before knockout (KO must not jump ahead of qualifiers).
  const sameTimeKo = match({
    id: "ko-tie",
    status: "scheduled",
    scheduledAt: "2026-07-04T10:40:00.000Z",
    phase: "knockout",
    sortOrder: 0,
  });
  const sameTimeGroup = match({
    id: "liga-tie",
    status: "scheduled",
    scheduledAt: "2026-07-04T10:40:00.000Z",
    phase: "group",
    sortOrder: 1,
  });
  assert(
    [sameTimeKo, sameTimeGroup].sort(matchSortAsc)[0]?.id === "liga-tie",
    "group before knockout when kickoff ties",
  );

  // U14 constellation regression: KO rows with earlier calendar dates must not
  // become "Nächstes Spiel" while league games remain open (data anomaly safe).
  const u14League = match({
    id: "u14-liga-1",
    status: "scheduled",
    scheduledAt: "2026-12-27T13:30:00.000Z",
    phase: "group",
    sortOrder: 0,
  });
  const u14League2 = match({
    id: "u14-liga-2",
    status: "scheduled",
    scheduledAt: "2026-12-27T13:40:00.000Z",
    phase: "group",
    sortOrder: 1,
  });
  const u14Qf = match({
    id: "u14-qf-1",
    status: "scheduled",
    scheduledAt: "2026-10-27T17:20:00.000Z",
    phase: "knockout",
    round: "quarterfinal",
    sortOrder: 100,
  });
  const u14Final = match({
    id: "u14-final",
    status: "scheduled",
    scheduledAt: "2026-10-27T18:30:00.000Z",
    phase: "knockout",
    round: "final",
    sortOrder: 400,
  });
  const u14Ordered = [u14Final, u14Qf, u14League2, u14League].sort(matchSortAsc);
  assert(u14Ordered[0]?.id === "u14-liga-1", "U14: first open league is next");
  assert(u14Ordered[1]?.id === "u14-liga-2", "U14: league stays chronological");
  assert(u14Ordered[2]?.id === "u14-qf-1", "U14: KO after league despite earlier ISO date");
  assert(u14Ordered[3]?.id === "u14-final", "U14: final last among sample");
  const u14Primary = selectPrimaryMatchMoment([u14Final, u14Qf, u14League2, u14League]);
  assert(
    u14Primary.kind === "next" && u14Primary.match?.id === "u14-liga-1",
    "U14: primary next is first league kickoff",
  );
  const u14Weitere = selectNextMatches(
    [u14Final, u14Qf, u14League2, u14League],
    "u14-liga-1",
    5,
  );
  assert(u14Weitere[0]?.id === "u14-liga-2", "U14: Weitere Spiele continue league first");
  assert(
    u14Weitere.every((row, index, all) => {
      if (index === 0) return true;
      const prev = all[index - 1]!;
      if (prev.phase !== "knockout" && row.phase === "knockout") return true;
      if (prev.phase === "knockout" && row.phase !== "knockout") return false;
      return true;
    }),
    "U14: Weitere Spiele never reintroduce league after KO started in list",
  );

  // „Kommende Partien ab …“ must use next open match kickoff, not tournament start.
  const fromLabel = upcomingMatchesFromLabel([next, next2], (iso) =>
    iso ? iso.slice(11, 16) : null,
  );
  assert(fromLabel === "10:40", "upcoming label uses next match clock, not 09:00 tournament start");

  assert(formatUpdatedAgo(null) === null, "no fake timestamp");
  assert(
    formatUpdatedAgo(new Date().toISOString())?.includes("Synchronisierung") ||
      formatUpdatedAgo(new Date().toISOString())?.includes("synchronisiert"),
    "relative sync wording",
  );
  assert(mapsSearchUrl("Sportpark", "Musterstr. 1")?.includes("maps"), "maps url");

  const finished = primaryMomentEmptyCopy({
    hasLive: false,
    hasScheduled: false,
    hasCompleted: true,
    startTimeLabel: null,
  });
  assert(finished.title.includes("beendet"), "finished title");
  assert(finished.body.includes("Turniertag ist beendet"), "finished body");

  const lull = primaryMomentEmptyCopy({
    hasLive: false,
    hasScheduled: true,
    hasCompleted: true,
    startTimeLabel: null,
  });
  assert(
    lull.title.includes("Pause") &&
      (lull.body.includes("Gerade läuft kein Spiel") ||
        lull.body.includes("Aktuell läuft kein Spiel")),
    "midday lull copy",
  );

  const view = readFileSync(join(process.cwd(), "src/components/live/LivePageView.tsx"), "utf8");
  assert(view.includes("LiveMatchCard"), "view uses LiveMatchCard");
  assert(view.includes("selectPrimaryMatchMoment"), "view uses primary moment");
  assert(view.includes("upcomingMatchesFromLabel"), "upcoming kickoff from next matches");
  assert(view.includes("LiveShareActions"), "view has share/QR");
  assert(view.includes("Auf der Anlage"), "venue section");
  assert(
    readFileSync(join(process.cwd(), "src/lib/db/helper-field-queries.ts"), "utf8").includes(
      "compareMatchesForScheduleOrder",
    ),
    "helper field board reuses shared schedule order",
  );
  assert(
    view.includes("Nächste Spiele") || view.includes("Weitere Spiele"),
    "next section",
  );
  assert(view.includes("Letzte Ergebnisse"), "results section");
  assert(
    view.includes("live-table") || view.includes("Ligaphase") || view.includes("Gruppen"),
    "groups/table section",
  );
  assert(!view.includes("MeinTurnierplanBadge"), "no duplicate LIVE MTP badge");
  assert(view.includes("LiveAutoRefresh"), "Hub-native auto refresh");
  assert(
    view.includes("KnockoutBracketToggle") || view.includes("TournamentKnockoutRounds"),
    "KO reuses Hub presenter",
  );
  assert(
    view.includes("Live-Ergebnisse und Tabellen") || view.includes("Hub-Live"),
    "Hub-native source line",
  );
  assert(!view.includes("Live-Daten via MeinTurnierplan"), "no MTP-as-source claim on /live");
  assert(view.includes("heroCompact"), "compact hero when no live primary");
  assert(view.includes("Letzte Synchronisierung") === false, "sync wording lives in helper");
  assert(!view.includes("formatUpdatedAgo"), "MTP sync ago not required on Hub /live");
  assert(view.includes("primaryMomentEmptyCopy"), "uses empty copy helper");

  assert(view.includes("FavoriteTeamsPanel"), "Meine Mannschaft panel");
  assert(view.includes("Spielpause") || view.includes("Spiel pausiert"), "pause day/primary labels");

  const card = readFileSync(join(process.cwd(), "src/components/live/LiveMatchCard.tsx"), "utf8");
  assert(card.includes('variant === "live"'), "live variant");
  assert(card.includes('variant === "next"') || card.includes('variant === "completed"'), "variants");
  assert(
    card.includes('data-live-match-grid="stack-vertical"') &&
      card.includes('data-live-match-grid="row-vs"') &&
      card.includes('data-live-match-grid="row-score"') &&
      card.includes("resolvePublicMatchLayout"),
    "explicit stack-vertical / row-vs / row-score layouts",
  );
  assert(
    card.includes("hyphens-none") &&
      card.includes("[overflow-wrap:normal]") &&
      !/\bbreak-words\b/.test(card),
    "long names wrap without mid-word hyphenation",
  );
  assert(card.includes("@container"), "container queries for card-width layouts");
  const layoutHelper = readFileSync(
    join(process.cwd(), "src/lib/live/public-match-layout.ts"),
    "utf8",
  );
  assert(
    layoutHelper.includes("stack-vertical") &&
      layoutHelper.includes("row-vs") &&
      layoutHelper.includes("row-score"),
    "public-match-layout resolver present",
  );
  assert(card.includes("min-w-0"), "min-w-0 shrink");
  assert(
    card.includes("PAUSE") || card.includes("SPIEL PAUSIERT"),
    "public pause badge",
  );
  assert(card.includes("pausedAt"), "pause uses match.pausedAt");
  assert(card.includes("LiveMatchClock"), "public live cards mount shared clock");
  assert(card.includes("computeMatchCountdown") === false, "card does not fork countdown math");
  assert(card.includes("serverNowIso"), "public cards receive server now for skew");
  assert(card.includes("predictedKickoffAt"), "next cards can show predicted kickoff");

  const favorites = readFileSync(
    join(process.cwd(), "src/components/live/FavoriteTeamsPanel.tsx"),
    "utf8",
  );
  assert(favorites.includes("ParticipantClubLogo"), "favorites show club logos");
  assert(favorites.includes("FavoriteStar") || favorites.includes("aria-pressed"), "favorite star/toggle");
  assert(favorites.includes("min-h-11"), "favorites touch target ≥44px");
  assert(favorites.includes("vfl-live-favorites:"), "favorites localStorage key preserved");

  const share = readFileSync(join(process.cwd(), "src/components/live/LiveShareActions.tsx"), "utf8");
  assert(share.includes("navigator.share"), "web share");
  assert(share.includes("clipboard"), "clipboard fallback");
  assert(share.includes("QRCode"), "local QR generation");
  assert(share.includes("showModal"), "dialog modal");

  return "ok";
}
