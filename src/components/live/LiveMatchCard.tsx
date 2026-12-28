"use client";

import type { ReactNode } from "react";
import { ParticipantClubLogo } from "@/components/tournaments/ParticipantClubLogo";
import { LiveMatchClock } from "@/components/live/LiveMatchClock";
import { LiveScoreFlash } from "@/components/live/LiveScoreFlash";
import type { LiveTeamRef } from "@/lib/db/live-queries";
import { displayScoreForLiveCard, displayPenaltyScore, displayWinnerSide } from "@/lib/control/live-score-display";
import { LIVE_TYPO, type MatchCardVariant } from "@/lib/live/match-center";
import {
  resolvePublicMatchLayout,
  type PublicMatchLayout,
} from "@/lib/live/public-match-layout";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import { cn } from "@/lib/cn";
import type { TournamentMatchRecord } from "@/types/schedule";

export type LiveMatchCardProps = {
  match: TournamentMatchRecord;
  home: LiveTeamRef;
  away: LiveTeamRef;
  variant: MatchCardVariant;
  fieldLabel: string | null;
  groupOrRoundLabel: string | null;
  featured?: boolean;
  hideScore?: boolean;
  /** Server now for public countdown skew correction (live variant only). */
  serverNowIso?: string;
  /**
   * Multi-live equal grid only → stack-vertical with uniform bands + VS.
   * Single-field featured does not set this flag.
   */
  equalMultiLive?: boolean;
  /** Optional match-event presentation; absent on all existing live pages. */
  eventContent?: ReactNode;
};

function scoreText(match: TournamentMatchRecord, variant: MatchCardVariant) {
  return displayScoreForLiveCard(match, variant);
}

function homeWon(match: TournamentMatchRecord) {
  return displayWinnerSide(match) === "home";
}

function awayWon(match: TournamentMatchRecord) {
  return displayWinnerSide(match) === "away";
}

function kickoffMeta(match: TournamentMatchRecord) {
  const planned = formatBerlinClock(match.scheduledAt);
  const predicted = formatBerlinClock(match.predictedKickoffAt);
  const showPredicted =
    Boolean(predicted) &&
    Boolean(planned) &&
    match.predictedKickoffAt != null &&
    match.scheduledAt != null &&
    match.predictedKickoffAt !== match.scheduledAt;
  return { planned, predicted, showPredicted };
}

function TeamVsMark({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center gap-2 self-center",
        compact ? "px-1" : "gap-2.5 px-1",
      )}
      data-live-team-vs="true"
      aria-hidden="true"
    >
      <span className={cn("h-px bg-line", compact ? "w-3" : "w-4 sm:w-5")} />
      <span
        className={cn(
          "font-semibold tracking-[0.16em] text-muted uppercase",
          compact ? "text-[10px]" : "text-[10px] sm:text-[11px]",
        )}
      >
        VS
      </span>
      <span className={cn("h-px bg-line", compact ? "w-3" : "w-4 sm:w-5")} />
    </div>
  );
}

export function LiveMatchCard({
  match,
  home,
  away,
  variant,
  fieldLabel,
  groupOrRoundLabel,
  featured = false,
  hideScore = false,
  serverNowIso,
  equalMultiLive = false,
  eventContent,
}: LiveMatchCardProps) {
  const layout: PublicMatchLayout = resolvePublicMatchLayout({
    variant,
    featured,
    equalMultiLive,
  });
  const metaParts = [fieldLabel, groupOrRoundLabel].filter(Boolean);
  const score = hideScore ? "VS" : scoreText(match, variant);
  const penaltyScore = hideScore ? null : displayPenaltyScore(match);
  const logoSize =
    featured || equalMultiLive ? "md" : variant === "live" ? "md" : "sm";
  const isPaused = variant === "live" && Boolean(match.pausedAt);
  const { planned, predicted, showPredicted } = kickoffMeta(match);
  const showClock =
    variant === "live" &&
    match.status === "live" &&
    !penaltyScore &&
    Boolean(match.actualStartedAt) &&
    Boolean(serverNowIso);

  const scoreNode = (
    <LiveScoreFlash
      matchId={match.id}
      score={score}
      enabled={variant === "live" && !hideScore}
      className={cn(
        "inline-block max-w-full font-display font-bold tabular-nums text-ink",
        featured || equalMultiLive
          ? "text-3xl sm:text-4xl lg:text-5xl"
          : "text-xl sm:text-2xl",
        variant === "live" && "text-navy",
      )}
    >
      {score}
    </LiveScoreFlash>
  );

  const nameClass = cn(
    "w-full min-w-0 max-w-full whitespace-normal hyphens-none break-normal [overflow-wrap:normal] [word-break:normal] font-medium leading-snug text-ink",
    featured || equalMultiLive
      ? "text-[13px] sm:text-[15px]"
      : "text-[12px] sm:text-[14px]",
  );

  const teamColumn = (
    side: "home" | "away",
    team: LiveTeamRef,
    won: boolean,
  ) => (
    <div
      className={cn(
        "flex min-w-0 flex-col items-center gap-1.5 text-center",
        equalMultiLive && layout === "stack-vertical" && "h-full justify-start",
      )}
      data-live-team={side}
    >
      <ParticipantClubLogo logoUrl={team.logoUrl} clubName={team.clubName} size={logoSize} />
      <span
        className={cn(
          nameClass,
          !hideScore && variant === "completed" && won && "font-semibold",
          (featured || equalMultiLive) && "sm:text-base",
        )}
      >
        {team.label}
      </span>
    </div>
  );

  const metaBlock = (
    <div
      className={cn(
        "flex min-w-0 flex-col justify-start gap-1.5",
        // Uniform meta band so long sponsor field names do not offset sibling cards.
        equalMultiLive && "min-h-[3.5rem] sm:min-h-[3.75rem]",
        layout !== "stack-vertical" && "min-h-0",
      )}
      data-live-match-meta="true"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className={cn(LIVE_TYPO.meta, "min-w-0 flex-1 text-muted")}>
          {variant === "live" ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  LIVE_TYPO.badge,
                  "shrink-0",
                  isPaused
                    ? "border border-amber-400 bg-amber-50 text-amber-950"
                    : "bg-brand-yellow text-navy",
                )}
              >
                {!isPaused ? (
                  <span className="h-2 w-2 animate-pulse rounded-full bg-brand-red" aria-hidden />
                ) : null}
                {isPaused ? "PAUSE" : "LIVE"}
              </span>
              {!equalMultiLive && metaParts.length > 0 ? (
                <span className="min-w-0 tracking-[0.04em] text-muted uppercase">
                  {metaParts.join(" · ")}
                </span>
              ) : null}
            </span>
          ) : (
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
              {showPredicted && predicted ? (
                <span
                  className="tabular-nums font-semibold text-navy"
                  title={planned ? `Geplant ${planned}` : undefined}
                >
                  Prognose {predicted}
                </span>
              ) : planned ? (
                <span className="tabular-nums text-ink/80">{planned}</span>
              ) : null}
              {metaParts.length > 0 ? <span>{metaParts.join(" · ")}</span> : null}
            </span>
          )}
        </div>
        {variant === "completed" ? (
          <span className={cn(LIVE_TYPO.badge, "shrink-0 bg-surface text-muted")}>Beendet</span>
        ) : null}
      </div>
      {/* Multi-live: field+phase on a second line with reserved height */}
      {equalMultiLive && metaParts.length > 0 ? (
        <p
          className="min-h-[2.25rem] text-[11px] leading-snug tracking-[0.04em] text-muted uppercase sm:min-h-[2.5rem] sm:text-[12px]"
          data-live-match-fieldline="true"
        >
          {metaParts.join(" · ")}
        </p>
      ) : null}
    </div>
  );

  const clockNode =
    showClock && serverNowIso ? (
      <LiveMatchClock
        actualStartedAt={match.actualStartedAt}
        durationMinutes={match.durationMinutes}
        pauseTotalSeconds={match.pauseTotalSeconds}
        pausedAt={match.pausedAt}
        serverNowIso={serverNowIso}
        featured={featured || equalMultiLive}
        className={cn(
          "w-full",
          layout === "stack-vertical"
            ? "mt-1.5 max-w-[12rem] sm:max-w-[14rem]"
            : "mt-1 max-w-[7.5rem] sm:max-w-[9rem]",
        )}
      />
    ) : null;

  /** A — vertical multi-live / featured stack */
  const stackBody = (
    <div
      className={cn(
        "mt-2.5 flex w-full min-w-0 flex-1 flex-col sm:mt-3",
        featured || equalMultiLive ? "gap-3 sm:gap-4" : "gap-2.5 sm:gap-3",
      )}
      data-live-match-grid="stack-vertical"
      data-live-match-stack="vertical"
    >
      <div
        className={cn(
          "grid w-full min-w-0 grid-cols-1 items-start gap-3",
          // Narrow: home → VS → away. Wide enough card: home | VS | away.
          "@min-[22rem]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @min-[22rem]:items-center @min-[22rem]:gap-x-2",
          equalMultiLive && "flex-1 content-start",
        )}
        data-live-match-teams="true"
      >
        {teamColumn("home", home, homeWon(match))}
        <div className="flex items-center justify-center py-0.5 @min-[22rem]:py-0">
          <TeamVsMark />
        </div>
        {teamColumn("away", away, awayWon(match))}
      </div>

      <div
        className={cn(
          "flex w-full min-w-0 flex-col items-center justify-center text-center",
          equalMultiLive && "mt-auto min-h-[5.75rem] justify-start pt-1 sm:min-h-[6.25rem]",
        )}
        data-live-match-score-block="true"
      >
        {scoreNode}
        {penaltyScore ? <span className="max-w-[8rem] text-center text-xs font-semibold text-navy" data-live-penalty-score>{penaltyScore}</span> : null}
        {clockNode}
      </div>
    </div>
  );

  /** B — next/scheduled horizontal: home · VS · away */
  const rowVsBody = (
    <div
      className="mt-2.5 grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2 gap-y-2 sm:mt-3 sm:gap-x-3"
      data-live-match-grid="row-vs"
      data-live-match-teams="true"
    >
      {teamColumn("home", home, false)}
      <div className="flex flex-col items-center justify-center self-center px-1">
        {hideScore ? scoreNode : <TeamVsMark compact />}
      </div>
      {teamColumn("away", away, false)}
    </div>
  );

  /** C/D — live schedule / finished: home · score(+clock) · away */
  const rowScoreBody = (
    <div
      className="mt-2.5 grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2 gap-y-2 sm:mt-3 sm:gap-x-3"
      data-live-match-grid="row-score"
      data-live-match-teams="true"
    >
      {teamColumn("home", home, homeWon(match))}
      <div
        className="flex min-w-0 shrink-0 flex-col items-center justify-center self-center px-1 text-center"
        data-live-match-score-block="true"
      >
        {scoreNode}
        {penaltyScore ? <span className="max-w-[8rem] text-center text-xs font-semibold text-navy" data-live-penalty-score>{penaltyScore}</span> : null}
        {clockNode}
      </div>
      {teamColumn("away", away, awayWon(match))}
    </div>
  );

  const body =
    layout === "stack-vertical"
      ? stackBody
      : layout === "row-vs"
        ? rowVsBody
        : rowScoreBody;

  return (
    <article
      className={cn(
        "@container flex w-full min-w-0 max-w-full flex-col bg-white",
        // Only stretch inside equal multi-live grids. Featured next/live heroes must
        // size to content — h-full on a section sibling of a heading overflows the
        // section and overlaps the following „Weitere Spiele“ heading on mobile.
        equalMultiLive && "h-full",
        featured || equalMultiLive
          ? "border-2 border-navy p-2.5 sm:p-5 lg:p-7"
          : "border border-line p-2.5 sm:p-4",
        variant === "live" && !featured && !equalMultiLive && !isPaused && "border-l-4 border-l-brand-yellow",
        isPaused && !featured && !equalMultiLive && "border-l-4 border-l-amber-400",
        variant === "completed" && "opacity-95",
      )}
      aria-label={`${home.label} gegen ${away.label}, Stand ${score}${isPaused ? ", pausiert" : ""}`}
      data-match-paused={isPaused ? "true" : undefined}
      data-live-match-card={featured || equalMultiLive ? "featured" : variant}
      data-live-layout={layout}
      data-live-equal-multi={equalMultiLive ? "true" : undefined}
    >
      {metaBlock}
      {body}
      {eventContent}
    </article>
  );
}

