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
 * R7.1.1: live cards reuse computeMatchCountdown via LiveMatchClock.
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
  const logoSize = featured ? "lg" : variant === "live" ? "md" : "sm";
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
        "inline-block font-display font-bold tabular-nums text-ink",
        featured ? "text-4xl sm:text-5xl lg:text-6xl" : "text-2xl sm:text-3xl",
        variant === "live" && "text-navy",
      )}
    >
      {score}
    </LiveScoreFlash>
  );

  return (
    <article
      className={cn(
        "bg-white",
        featured ? "border-2 border-navy p-5 sm:p-7" : "border border-line p-4 sm:p-5",
        variant === "live" && !featured && !isPaused && "border-l-4 border-l-brand-yellow",
        isPaused && !featured && "border-l-4 border-l-amber-400",
        variant === "completed" && "opacity-95",
      )}
      aria-label={`${home.label} gegen ${away.label}, Stand ${score}${isPaused ? ", pausiert" : ""}`}
      data-match-paused={isPaused ? "true" : undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className={cn(LIVE_TYPO.meta, "min-w-0 text-muted")}>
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
              {planned ? (
                <span className="tabular-nums text-ink/80">
                  {showPredicted ? `Geplant ${planned}` : planned}
                </span>
              ) : null}
              {showPredicted && predicted ? (
                <span className="tabular-nums font-semibold text-navy">
                  Prognose {predicted}
                </span>
              ) : null}
              {metaParts.length > 0 ? <span>{metaParts.join(" · ")}</span> : null}
            </span>
          )}
        </div>
        {variant === "completed" ? (
          <span className={cn(LIVE_TYPO.badge, "bg-surface text-muted")}>Beendet</span>
        ) : null}
      </div>

      {/* Mobile stack – PROD-001 safe */}
      <div className="mt-4 flex flex-col gap-3 sm:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <ParticipantClubLogo logoUrl={home.logoUrl} clubName={home.clubName} size={logoSize} />
          <span
            className={cn(
              "min-w-0 flex-1 break-words font-medium text-ink",
              featured ? "text-base" : "text-[14px]",
              !hideScore && variant === "completed" && homeWon(match) && "font-semibold",
            )}
          >
            {home.label}
          </span>
        </div>
        <div className="text-center">{scoreNode}</div>
        <div className="flex min-w-0 items-center gap-3">
          <ParticipantClubLogo logoUrl={away.logoUrl} clubName={away.clubName} size={logoSize} />
          <span
            className={cn(
              "min-w-0 flex-1 break-words font-medium text-ink",
              featured ? "text-base" : "text-[14px]",
              !hideScore && variant === "completed" && awayWon(match) && "font-semibold",
            )}
          >
            {away.label}
          </span>
        </div>
        {featured && planned && variant !== "live" ? (
          <p className={cn(LIVE_TYPO.meta, "text-center")}>
            {showPredicted ? `Geplant ${planned} · Prognose ${predicted}` : planned}
          </p>
        ) : null}
      </div>

      {/* Compact desktop row – logos stronger, score prioritized, meta stays quiet */}
      {!featured ? (
        <div className="mt-4 hidden grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 sm:grid">
          <div className="flex min-w-0 items-center gap-3 justify-self-start">
            <ParticipantClubLogo logoUrl={home.logoUrl} clubName={home.clubName} size="md" />
            <span
              className={cn(
                "min-w-0 truncate text-[15px] font-medium text-ink",
                !hideScore && variant === "completed" && homeWon(match) && "font-semibold",
              )}
            >
              {home.label}
            </span>
          </div>
          <div className="min-w-[4.5rem] text-center">{scoreNode}</div>
          <div className="flex min-w-0 items-center gap-3 justify-self-end text-right">
            <span
              className={cn(
                "min-w-0 truncate text-[15px] font-medium text-ink",
                !hideScore && variant === "completed" && awayWon(match) && "font-semibold",
              )}
            >
              {away.label}
            </span>
            <ParticipantClubLogo logoUrl={away.logoUrl} clubName={away.clubName} size="md" />
          </div>
        </div>
      ) : (
        <div className="mt-6 hidden grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-6 sm:grid">
          <div className="flex min-w-0 flex-col items-center gap-3 text-center">
            <ParticipantClubLogo logoUrl={home.logoUrl} clubName={home.clubName} size={logoSize} />
            <span
              className={cn(
                "min-w-0 break-words text-lg font-semibold text-ink",
                !hideScore && variant === "completed" && homeWon(match) && "font-bold",
              )}
            >
              {home.label}
            </span>
          </div>
          <div className="px-2 text-center">{scoreNode}</div>
          <div className="flex min-w-0 flex-col items-center gap-3 text-center">
            <ParticipantClubLogo logoUrl={away.logoUrl} clubName={away.clubName} size={logoSize} />
            <span
              className={cn(
                "min-w-0 break-words text-lg font-semibold text-ink",
                !hideScore && variant === "completed" && awayWon(match) && "font-bold",
              )}
            >
              {away.label}
            </span>
          </div>
        </div>
      )}

      {showClock && serverNowIso ? (
        <LiveMatchClock
          actualStartedAt={match.actualStartedAt}
          durationMinutes={match.durationMinutes}
          pauseTotalSeconds={match.pauseTotalSeconds}
          pausedAt={match.pausedAt}
          serverNowIso={serverNowIso}
          featured={featured}
        />
      ) : null}
    </article>
  );
}
