"use client";

import { ParticipantClubLogo } from "@/components/tournaments/ParticipantClubLogo";
import { LiveMatchClock } from "@/components/live/LiveMatchClock";
import { LiveScoreFlash } from "@/components/live/LiveScoreFlash";
import type { LiveTeamRef } from "@/lib/db/live-queries";
import { displayScoreForLiveCard } from "@/lib/control/live-score-display";
import { LIVE_TYPO, type MatchCardVariant } from "@/lib/live/match-center";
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
};

/**
 * R7.1B: live variant shows the interim score (display only); completed shows
 * the official score. Interim is never written to or promoted to official.
 * R7.1.1: live cards reuse shared countdown math via LiveMatchClock.
 * R7.1.1 layout: logos + names above centered score / rest time / progress.
 */
function scoreText(match: TournamentMatchRecord, variant: MatchCardVariant) {
  return displayScoreForLiveCard(match, variant);
}

function homeWon(match: TournamentMatchRecord) {
  if (match.homeScore == null || match.awayScore == null) {
    return false;
  }
  return match.homeScore > match.awayScore;
}

function awayWon(match: TournamentMatchRecord) {
  if (match.homeScore == null || match.awayScore == null) {
    return false;
  }
  return match.awayScore > match.homeScore;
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
}: LiveMatchCardProps) {
  const metaParts = [fieldLabel, groupOrRoundLabel].filter(Boolean);
  const score = hideScore ? "VS" : scoreText(match, variant);
  const logoSize = featured ? "md" : variant === "live" ? "md" : "sm";
  const isPaused = variant === "live" && Boolean(match.pausedAt);
  const { planned, predicted, showPredicted } = kickoffMeta(match);
  const showClock =
    variant === "live" &&
    match.status === "live" &&
    Boolean(match.actualStartedAt) &&
    Boolean(serverNowIso);

  const scoreNode = (
    <LiveScoreFlash
      matchId={match.id}
      score={score}
      enabled={variant === "live" && !hideScore}
      className={cn(
        "inline-block max-w-full font-display font-bold tabular-nums text-ink",
        featured ? "text-3xl sm:text-4xl lg:text-5xl" : "text-xl sm:text-2xl",
        variant === "live" && "text-navy",
      )}
    >
      {score}
    </LiveScoreFlash>
  );

  const nameClass = cn(
    // Prefer wrap at spaces; avoid mid-word hyphenation / truncation.
    "w-full min-w-0 max-w-full hyphens-none break-normal whitespace-normal font-medium leading-snug text-ink",
    featured ? "text-[13px] sm:text-[15px]" : "text-[12px] sm:text-[14px]",
  );

  return (
    <article
      className={cn(
        "@container flex h-full w-full min-w-0 max-w-full flex-col bg-white",
        featured ? "border-2 border-navy p-2.5 sm:p-5 lg:p-7" : "border border-line p-2.5 sm:p-4",
        variant === "live" && !featured && !isPaused && "border-l-4 border-l-brand-yellow",
        isPaused && !featured && "border-l-4 border-l-amber-400",
        variant === "completed" && "opacity-95",
      )}
      aria-label={`${home.label} gegen ${away.label}, Stand ${score}${isPaused ? ", pausiert" : ""}`}
      data-match-paused={isPaused ? "true" : undefined}
      data-live-match-card={featured ? "featured" : variant}
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className={cn(LIVE_TYPO.meta, "min-w-0 flex-1 text-muted")}>
          {variant === "live" ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  LIVE_TYPO.badge,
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
              {metaParts.length > 0 ? (
                <span className="tracking-[0.04em] text-muted uppercase">{metaParts.join(" · ")}</span>
              ) : null}
            </span>
          ) : (
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
              {showPredicted && predicted ? (
                <span className="tabular-nums font-semibold text-navy" title={planned ? `Geplant ${planned}` : undefined}>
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

      {/*
        Teams (logo + name) above centered score — Helper-like stack.
        Narrow cards (@container): stack home then away vertically.
      */}
      <div
        className={cn(
          "mt-2.5 flex w-full min-w-0 flex-col sm:mt-3",
          featured ? "gap-3 sm:gap-4" : "gap-2.5 sm:gap-3",
        )}
        data-live-match-grid="teams-above-score"
      >
        <div
          className={cn(
            "grid w-full min-w-0 items-start",
            // Narrow equal cards in multi-live grids: vertical team stack.
            "grid-cols-1 gap-3 @min-[220px]:grid-cols-2 @min-[220px]:gap-x-3 @min-[220px]:gap-y-1",
          )}
          data-live-match-teams="true"
        >
          <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
            <ParticipantClubLogo logoUrl={home.logoUrl} clubName={home.clubName} size={logoSize} />
            <span
              className={cn(
                nameClass,
                !hideScore && variant === "completed" && homeWon(match) && "font-semibold",
                featured && "sm:text-base",
              )}
            >
              {home.label}
            </span>
          </div>

          <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
            <ParticipantClubLogo logoUrl={away.logoUrl} clubName={away.clubName} size={logoSize} />
            <span
              className={cn(
                nameClass,
                !hideScore && variant === "completed" && awayWon(match) && "font-semibold",
                featured && "sm:text-base",
              )}
            >
              {away.label}
            </span>
          </div>
        </div>

        <div className="flex w-full min-w-0 flex-col items-center justify-center text-center">
          {scoreNode}
          {showClock && serverNowIso ? (
            <LiveMatchClock
              actualStartedAt={match.actualStartedAt}
              durationMinutes={match.durationMinutes}
              pauseTotalSeconds={match.pauseTotalSeconds}
              pausedAt={match.pausedAt}
              serverNowIso={serverNowIso}
              featured={featured}
              className="mt-1.5 w-full max-w-[12rem] sm:max-w-[14rem]"
            />
          ) : null}
        </div>
      </div>
    </article>
  );
}
