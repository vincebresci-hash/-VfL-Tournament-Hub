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
  /**
   * Multi-live equal grid only: subtle VS between teams + uniform meta/score
   * band heights so side-by-side cards align. Single-field stays unchanged.
   */
  equalMultiLive?: boolean;
};

/**
 * R7.1B: live variant shows the interim score (display only); completed shows
 * the official score. Interim is never written to or promoted to official.
 * R7.1.1: live cards reuse shared countdown math via LiveMatchClock.
 *
 * Layout contract (Owner 2026-12-10):
 * Score/timer MUST NEVER sit between the two teams. Body is always a vertical
 * stack: teams (logo+name) → centered score → rest time → progress.
 * Team pair uses @container width (not viewport) for 1-col vs 2-col.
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

function TeamVsDivider({ stacked }: { stacked?: boolean }) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center self-center",
        stacked ? "w-full gap-3 py-0.5" : "gap-2 px-0.5",
      )}
      data-live-team-vs="true"
      aria-hidden="true"
    >
      <span
        className={cn(
          "bg-line",
          stacked ? "h-px w-8" : "hidden h-px w-3 @min-[22rem]:block sm:w-4",
        )}
      />
      <span className="text-[10px] font-semibold tracking-[0.16em] text-muted uppercase sm:text-[11px]">
        VS
      </span>
      <span
        className={cn(
          "bg-line",
          stacked ? "h-px w-8" : "hidden h-px w-3 @min-[22rem]:block sm:w-4",
        )}
      />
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
  const showTeamVs = equalMultiLive;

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

  // Prefer wrap at spaces only — never force mid-token breaks on club names.
  const nameClass = cn(
    "w-full min-w-0 max-w-full whitespace-normal hyphens-none break-normal [overflow-wrap:normal] [word-break:normal] font-medium leading-snug text-ink",
    featured ? "text-[13px] sm:text-[15px]" : "text-[12px] sm:text-[14px]",
  );

  const teamColumnClass = cn(
    "flex min-w-0 flex-col items-center gap-1.5 text-center",
    equalMultiLive && "h-full justify-start",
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
      data-live-layout="teams-above-score"
      data-live-equal-multi={equalMultiLive ? "true" : undefined}
    >
      {/* 1–2: LIVE + field + phase — fixed band height for equal multi-live rows */}
      <div
        className={cn(
          "flex min-w-0 flex-wrap items-start justify-between gap-2",
          equalMultiLive && "min-h-[3.25rem] sm:min-h-[3.5rem]",
        )}
        data-live-match-meta="true"
      >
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
              {metaParts.length > 0 ? (
                <span className="min-w-0 tracking-[0.04em] text-muted uppercase">
                  {metaParts.join(" · ")}
                </span>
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
        Vertical stack only — NEVER home | score | away.
        Teams may be 1-col or 2-col based on CARD width (@container ≥ 22rem).
        equalMultiLive: grow teams band + pin score band so sibling cards align.
      */}
      <div
        className={cn(
          "mt-2.5 flex w-full min-w-0 flex-1 flex-col sm:mt-3",
          featured ? "gap-3 sm:gap-4" : "gap-2.5 sm:gap-3",
        )}
        data-live-match-grid="teams-above-score"
        data-live-match-stack="vertical"
      >
        {/* 3: logos + full team names (+ optional subtle VS) */}
        <div
          className={cn(
            "grid w-full min-w-0 items-start gap-3",
            equalMultiLive && "flex-1 content-start",
            showTeamVs
              ? // Narrow: stack home → VS → away. Wide: home | VS | away.
                "grid-cols-1 @min-[22rem]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @min-[22rem]:items-center @min-[22rem]:gap-x-2"
              : "grid-cols-1 @min-[22rem]:grid-cols-2 @min-[22rem]:gap-x-4",
          )}
          data-live-match-teams="true"
        >
          <div className={teamColumnClass} data-live-team="home">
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

          {showTeamVs ? (
            <>
              {/* Stacked VS (narrow cards) */}
              <div className="@min-[22rem]:hidden">
                <TeamVsDivider stacked />
              </div>
              {/* Side VS with hairlines (wide cards) */}
              <div className="hidden @min-[22rem]:flex @min-[22rem]:items-center @min-[22rem]:justify-center">
                <TeamVsDivider />
              </div>
            </>
          ) : null}

          <div className={teamColumnClass} data-live-team="away">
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

        {/* 4–6: centered score → rest time → progress (never beside teams) */}
        <div
          className={cn(
            "flex w-full min-w-0 flex-col items-center justify-center text-center",
            equalMultiLive && "mt-auto min-h-[5.75rem] justify-start pt-1 sm:min-h-[6.25rem]",
          )}
          data-live-match-score-block="true"
        >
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
