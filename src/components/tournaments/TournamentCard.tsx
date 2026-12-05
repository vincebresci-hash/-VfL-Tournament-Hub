import Link from "next/link";
import { TournamentImageFrame } from "@/components/brand/TournamentImageFrame";
import { StatusBadge } from "@/components/tournaments/StatusBadge";
import {
  applicationBadgeClassName,
  getPublicApplicationState,
  isPublicApplicationAllowed,
  publicApplicationStateLabel,
  publicTournamentCardBadges,
} from "@/lib/public-application-state";
import { getDisplayCapacity } from "@/lib/public-tournament";
import { formatDateDe } from "@/lib/format";
import { getEffectiveTournamentStatus } from "@/lib/tournament-status";
import { MeinTurnierplanBadge } from "@/components/tournaments/MeinTurnierplanPublicButton";
import { isMeinTurnierplanPublic } from "@/lib/mein-turnierplan";
import { tournamentImageObjectPosition } from "@/data/tournaments";
import {
  isBrandedSeriesTournamentImageSrc,
  isJuniorinnenSommercupTournamentImageSrc,
  isKskTournamentImageSrc,
  isNlzCupTournamentImageSrc,
  isSommercupTournamentImageSrc,
  resolveTournamentCardImageSrc,
} from "@/data/tournament-images";
import { cn } from "@/lib/cn";
import type { PublicTournament } from "@/types/tournament";

type TournamentCardProps = {
  tournament: PublicTournament;
  applicationsEnabled?: boolean;
  waitlistEnabled?: boolean;
};

/** Shared card media ratio — standard, KSK, Sommercup and NLZ-Cup use the same height. */
export const TOURNAMENT_CARD_IMAGE_ASPECT_CLASS = "aspect-[4/3]";

export function TournamentCard({
  tournament,
  applicationsEnabled = true,
  waitlistEnabled = true,
}: TournamentCardProps) {
  const applicationGate = {
    status: tournament.status,
    applicationsEnabled,
    applicationsOpen: tournament.applicationsOpen,
    archivedAt: tournament.archivedAt,
    availableSlots: tournament.availableSlots,
    waitlistEnabled: waitlistEnabled && tournament.waitlistEnabled,
    isFull: tournament.isFull,
    applicationStart: tournament.applicationStart,
    applicationDeadline: tournament.applicationDeadline,
    maxTeams: tournament.maxTeams,
  };
  const applicationState = getPublicApplicationState(applicationGate);
  const canApply = isPublicApplicationAllowed(applicationGate);
  const capacity = getDisplayCapacity(tournament);
  const effectiveStatus = getEffectiveTournamentStatus({
    dbStatus: tournament.status,
    maxTeams: tournament.maxTeams,
    confirmedParticipants: tournament.confirmedTeams,
    archivedAt: tournament.archivedAt,
  });
  const href = `/turniere/${tournament.slug}`;
  const applyHref = `/turniere/${tournament.slug}/bewerben`;
  const showMeinTurnierplan = isMeinTurnierplanPublic(tournament);
  const isKskImage = isKskTournamentImageSrc(tournament.image);
  const isSommercupImage = isSommercupTournamentImageSrc(tournament.image);
  const isNlzCupImage = isNlzCupTournamentImageSrc(tournament.image);
  const isJuniorinnenImage = isJuniorinnenSommercupTournamentImageSrc(tournament.image);
  const isBrandedSeries = isBrandedSeriesTournamentImageSrc(tournament.image);
  const cardImageSrc = resolveTournamentCardImageSrc(tournament.image);
  const applyLabel =
    applicationState === "waitlist" ? "Warteliste →" : "Bewerben →";

  return (
    <article
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-[12px] border border-line bg-white",
        "shadow-[0_1px_2px_rgba(16,20,28,0.04)]",
        "transition-[transform,box-shadow,border-color] duration-200",
        "hover:-translate-y-0.5 hover:border-navy/12 hover:shadow-[0_10px_24px_rgba(16,20,28,0.07)]",
      )}
      data-tournament-card=""
      data-card-image-aspect="4/3"
      data-card-image-fit="cover"
      data-card-ksk={isKskImage ? "true" : "false"}
      data-card-sommercup={isSommercupImage ? "true" : "false"}
      data-card-nlz-cup={isNlzCupImage ? "true" : "false"}
      data-card-juniorinnen-sommercup={isJuniorinnenImage ? "true" : "false"}
    >
      <Link
        href={href}
        className="relative block shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
        aria-label={`${tournament.name} – Turnier ansehen`}
      >
        {/*
          Shared 4:3 object-cover frame for standard + branded series.
          KSK maps square DB identity → landscape card asset; Sommercup /
          NLZ-Cup / Juniorinnen are already 4:3. Branded series skip the
          extra VfL crest overlay.
        */}
        <TournamentImageFrame
          src={cardImageSrc}
          alt=""
          className="w-full"
          aspectClassName={TOURNAMENT_CARD_IMAGE_ASPECT_CLASS}
          sizes="(min-width: 1280px) 320px, (min-width: 768px) 50vw, 100vw"
          objectPosition={tournamentImageObjectPosition(tournament.ageGroup)}
          imageFit="cover"
          showCrest={!isBrandedSeries}
          imageClassName="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
        />
      </Link>

      <div className="flex min-h-0 flex-1 flex-col px-4 pt-4 pb-4 sm:px-5 sm:pt-5 sm:pb-5">
        <p className="text-[11px] font-medium tracking-[0.08em] text-muted uppercase">
          <span className="text-ink">{tournament.ageGroup}</span>
          <span className="mx-1.5 text-line" aria-hidden="true">
            ·
          </span>
          <time dateTime={tournament.date}>{formatDateDe(tournament.date)}</time>
        </p>

        <h3 className="mt-2 line-clamp-2 min-h-[2.5rem] font-display text-[1.15rem] leading-snug font-bold tracking-wide text-ink uppercase sm:min-h-[2.75rem] sm:text-lg">
          <Link
            href={href}
            className="transition-colors hover:text-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
          >
            {tournament.name}
          </Link>
        </h3>

        <p className="mt-1.5 line-clamp-1 min-h-5 text-[13px] leading-5 text-muted">
          {tournament.location || "\u00A0"}
        </p>

        <div className="mt-3 flex min-h-6 flex-wrap items-center gap-1.5">
          {/* E2: a single coherent badge set — never "offen" next to "geschlossen". */}
          {publicTournamentCardBadges(effectiveStatus, applicationState).map((badge) =>
            badge.kind === "status" ? (
              <StatusBadge key="status" status={badge.status} />
            ) : (
              <span
                key="application"
                className={cn(
                  "inline-flex px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase",
                  applicationBadgeClassName(badge.state),
                )}
              >
                {publicApplicationStateLabel[badge.state]}
              </span>
            ),
          )}
          {showMeinTurnierplan ? (
            <MeinTurnierplanBadge
              date={tournament.date}
              status={effectiveStatus}
              meinTurnierplanEnabled={tournament.meinTurnierplanEnabled}
              meinTurnierplanUrl={tournament.meinTurnierplanUrl}
            />
          ) : null}
        </div>

        <p className="mt-3 min-h-4 text-[12px] font-medium tracking-[0.04em] text-ink">
          {capacity ? <>Max. {capacity.maxTeams} Teams</> : "\u00A0"}
        </p>

        <div className="mt-auto flex flex-col gap-2.5 pt-5">
          {canApply ? (
            <>
              <Link
                href={applyHref}
                className="inline-flex min-h-11 w-full items-center justify-center bg-brand-yellow px-4 text-[12px] font-semibold tracking-[0.08em] text-navy uppercase transition-colors hover:bg-[#ffe066] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
              >
                {applyLabel}
              </Link>
              <Link
                href={href}
                className="inline-flex min-h-10 items-center justify-center text-[12px] font-semibold tracking-[0.08em] text-ink uppercase transition-colors hover:text-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
              >
                Turnier ansehen
              </Link>
            </>
          ) : applicationState === "coming-soon" ? (
            <>
              <span className="inline-flex min-h-11 w-full items-center justify-center border border-line px-4 text-[12px] font-semibold tracking-[0.08em] text-muted uppercase">
                Demnächst bewerben
              </span>
              <Link
                href={href}
                className="inline-flex min-h-10 items-center justify-center text-[12px] font-semibold tracking-[0.08em] text-ink uppercase transition-colors hover:text-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
              >
                Turnier ansehen
              </Link>
            </>
          ) : (
            <Link
              href={href}
              className="inline-flex min-h-11 w-full items-center justify-center border border-navy/15 bg-navy px-4 text-[12px] font-semibold tracking-[0.08em] text-white uppercase transition-colors hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
            >
              Turnier ansehen
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
