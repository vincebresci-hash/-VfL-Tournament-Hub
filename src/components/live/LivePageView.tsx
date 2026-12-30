import Link from "next/link";
import type { ReactNode } from "react";
import { ParticipantClubLogo } from "@/components/tournaments/ParticipantClubLogo";
import { KnockoutBracketToggle } from "@/components/tournaments/KnockoutBracketToggle";
import { IconCalendar, IconPin } from "@/components/ui/icons";
import { Container } from "@/components/layout/Container";
import { LiveAutoRefresh } from "@/components/live/LiveAutoRefresh";
import { LiveMatchCard } from "@/components/live/LiveMatchCard";
import { GoalTickerContent } from "@/components/live/GoalTickerContent";
import { BambiniSponsorLive } from "@/components/live/BambiniSponsorLive";
import { latestCompletedOnField } from "@/lib/live/bambini-sponsor";
import { goalTickerForMatch, goalTickerFieldSettings } from "@/lib/live/goal-ticker";
import { LiveSchedulePanel } from "@/components/live/LiveSchedulePanel";
import { LiveShareActions } from "@/components/live/LiveShareActions";
import { LiveStickyNav } from "@/components/live/LiveStickyNav";
import { LiveTournamentProgress } from "@/components/live/LiveTournamentProgress";
import type { LivePageData, LiveTeamRef } from "@/lib/db/live-queries";
import { MatchCenterLive } from "@/components/live/MatchCenterLive";
import { isPilotTournament, parseMatchCenter } from "@/lib/live/smart-match-center";
import { resolveLiveTeam } from "@/lib/live/live-standings";
import {
  LIVE_TYPO,
  mapsSearchUrl,
  nextMatchForParticipant,
  upcomingMatchesFromLabel,
  primaryMomentEmptyCopy,
  selectLiveMatches,
  selectNextMatches,
  selectPrimaryMatchMoment,
  selectRecentResults,
} from "@/lib/live/match-center";
import {
  buildLiveQualificationModel,
  inferClassicCutoffFromKnockoutSize,
  liveRowQualification,
  qualificationRowClassName,
} from "@/lib/live/live-qualification";
import { isChampionsLeaguePhaseComplete } from "@/lib/tournaments/champions-league-public";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import { leaguePhaseDisplayLabel } from "@/lib/schedule/competition-phase-label";
import { knockoutHasResults, knockoutRoundLabel } from "@/lib/schedule/knockout";
import { formatDateDe, formatTimeDe } from "@/lib/format";
import { getSiteUrl } from "@/lib/site";
import {
  getEffectiveTournamentStatus,
  tournamentStatusClassName,
  tournamentStatusLabel,
} from "@/lib/tournament-status";
import { nonempty } from "@/lib/text";
import { cn } from "@/lib/cn";
import type { PublicTournament } from "@/types/tournament";
import type { TournamentMatchRecord } from "@/types/schedule";
import type { TournamentSponsors } from "@/types/partner";
import { MainSponsor, PartnerStrip } from "@/components/sponsors/TournamentSponsorSection";
import { FavoriteTeamsPanel } from "@/components/live/FavoriteTeamsPanel";
import { LIVE_MOBILE_ABNAHME_PUBLIC_ID } from "@/lib/live/live-abnahme-ids";
import { tournamentScoringEnabled } from "@/lib/schedule/tournament-navigation";
import { buildTimePredictionModel } from "@/lib/control/time-predictions";

type LivePageViewProps = {
  data: LivePageData;
  sponsors?: TournamentSponsors;
  spectatorPollOnly?: boolean;
  refreshSlot?: ReactNode;
  viewNowIso?: string;
  snapshotGeneratedAt?: string;
  canonicalSiteUrl?: string;
  buildSha?: string | null;
  staleClock?: boolean;
};

function fieldLabel(
  match: TournamentMatchRecord,
  fieldNameById: Map<string, string>,
) {
  if (!match.fieldId) {
    return null;
  }
  return fieldNameById.get(match.fieldId) ?? "Feld";
}

function groupOrRoundLabel(
  match: TournamentMatchRecord,
  groupNameById: Map<string, string>,
) {
  if (match.groupId) {
    return groupNameById.get(match.groupId) ?? "Gruppe";
  }
  if (match.round) {
    return knockoutRoundLabel[match.round] ?? "KO";
  }
  return null;
}

function SideTournamentCard({
  tournament,
  href,
}: {
  tournament: PublicTournament;
  href: string;
}) {
  const effectiveStatus = getEffectiveTournamentStatus({
    dbStatus: tournament.status,
    maxTeams: tournament.maxTeams,
    confirmedParticipants: tournament.confirmedTeams,
    archivedAt: tournament.archivedAt,
  });

  return (
    <Link
      href={href}
      className="block bg-white p-4 ring-1 ring-line transition-colors hover:ring-navy/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex bg-brand-yellow px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.06em] text-navy uppercase">
          {tournament.ageGroup}
        </span>
        <span
          className={cn(
            "px-1.5 py-0.5 text-[11px] font-semibold tracking-[0.08em] uppercase",
            tournamentStatusClassName[effectiveStatus],
          )}
        >
          {tournamentStatusLabel[effectiveStatus]}
        </span>
      </div>
      <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-muted">
        <IconCalendar className="h-3.5 w-3.5 text-brand-yellow" />
        <time dateTime={tournament.date}>{formatDateDe(tournament.date)}</time>
      </p>
      <h3 className="mt-2 font-display text-base font-bold tracking-wide text-ink uppercase">
        {tournament.name}
      </h3>
      {tournament.location ? (
        <p className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] text-muted">
          <IconPin className="h-3.5 w-3.5 text-brand-yellow" />
          {tournament.location}
        </p>
      ) : null}
    </Link>
  );
}

function SectionHeading({ children }: { children: ReactNode }) {
  return <h2 className={LIVE_TYPO.section}>{children}</h2>;
}

function ParticipantCard({
  team,
  groupName,
  nextHint,
}: {
  team: LiveTeamRef;
  groupName: string | null;
  nextHint: string | null;
}) {
  return (
    <li className="flex min-w-0 items-center gap-3 bg-white px-3 py-3 ring-1 ring-line">
      <ParticipantClubLogo logoUrl={team.logoUrl} clubName={team.clubName} size="md" />
      <div className="min-w-0">
        <p className="truncate text-[15px] font-semibold text-ink">{team.label}</p>
        {groupName ? <p className={cn(LIVE_TYPO.meta, "mt-0.5")}>{groupName}</p> : null}
        {nextHint ? <p className={cn(LIVE_TYPO.meta, "mt-1 text-ink/70")}>{nextHint}</p> : null}
      </div>
    </li>
  );
}

export function LivePageView({ data, sponsors = { mainSponsor: null, partners: [] }, spectatorPollOnly = false, refreshSlot, viewNowIso, snapshotGeneratedAt, canonicalSiteUrl, buildSha, staleClock = false }: LivePageViewProps) {
  const {
    primary,
    todayAlso,
    upcoming,
    past,
    stage,
    teamMap,
    groups,
    knockoutRounds,
    knockoutBracketRounds,
    knockoutPlacements,
    participants,
    capacity,
    showLiveSpielplanCta,
    league,
  } = data;

  const stageGroups = stage?.groups ?? [];
  const fieldNameById = new Map((stage?.fields ?? []).map((field) => [field.id, field.name]));
  const matches = stage?.matches ?? [];
  const primaryMoment = selectPrimaryMatchMoment(matches);
  const primaryMatchId = primaryMoment.match?.id ?? null;
  const liveMatches = selectLiveMatches(matches);
  const multiLive = liveMatches.length >= 2;
  // When multiple live: exclude all live IDs from "next" so no live card repeats below.
  const nextExcludeId = multiLive ? null : primaryMatchId;
  const nextMatches = selectNextMatches(
    multiLive ? matches.filter((match) => match.status !== "live") : matches,
    nextExcludeId,
    5,
  );
  const recentResults = selectRecentResults(matches, 5);
  const hasLiveMatch = matches.some((match) => match.status === "live");
  const hasPausedMatch = matches.some((match) => match.status === "live" && match.pausedAt);
  const hasActiveLiveMatch = matches.some((match) => match.status === "live" && !match.pausedAt);
  const hasScheduledMatch = matches.some((match) => match.status === "scheduled");
  const hasCompletedMatch = recentResults.length > 0;
  const serverNowIso = viewNowIso ?? new Date().toISOString();
  const timeModel =
    matches.length > 0
      ? buildTimePredictionModel(matches, { now: serverNowIso })
      : null;
  // Public Prognose overlay only after real play (live/completed). Pre-start
  // always shows planned kickoffs — never wall-clock "Prognose ≈ now".
  const allowForecastOverlay =
    (timeModel?.summary.liveCount ?? 0) > 0 ||
    (timeModel?.summary.completedCount ?? 0) > 0;
  const displayMatch = (match: TournamentMatchRecord): TournamentMatchRecord => {
    if (!allowForecastOverlay) {
      // Clear stale stored predictions for display; never writes DB.
      return match.predictedKickoffAt == null
        ? match
        : { ...match, predictedKickoffAt: null };
    }
    const prediction = timeModel?.matches.find((row) => row.matchId === match.id);
    if (!prediction || prediction.delayMinutes <= 0 || !prediction.predictedKickoff) {
      return match.predictedKickoffAt == null
        ? match
        : { ...match, predictedKickoffAt: null };
    }
    // Display-only overlay; never writes predicted_kickoff_at.
    return { ...match, predictedKickoffAt: prediction.predictedKickoff };
  };
  const progressPredictedEnd = allowForecastOverlay
    ? (timeModel?.summary.predictedTournamentEnd ?? null)
    : null;
  const progressDelayMinutes = allowForecastOverlay
    ? (timeModel?.summary.tournamentDelayMinutes ?? 0)
    : 0;
  const tournamentDayFinished = !hasLiveMatch && !hasScheduledMatch && hasCompletedMatch;
  const hasLivePrimary = primaryMoment.kind === "live";
  const heroCompact = !hasLivePrimary;
  const hasKnockout =
    knockoutRounds.length > 0 ||
    knockoutBracketRounds.length > 0 ||
    knockoutPlacements.length > 0;
  const isChampionsLeague = league.competitionFormat === "champions-league";
  const looksLikeChampionsLeague =
    isChampionsLeague ||
    (stageGroups.length === 1 &&
      matches.some((match) => match.phase === "knockout") &&
      participants.length >= 8);
  // Prefer stored competition_format; heuristic only when format is unset.
  const leaguePhaseLabel =
    league.competitionFormat != null
      ? leaguePhaseDisplayLabel(league.competitionFormat)
      : looksLikeChampionsLeague
        ? "Ligaphase"
        : null;
  const groupNameById = new Map(
    stageGroups.map((group) => [
      group.id,
      leaguePhaseLabel === "Ligaphase" ? "Ligaphase" : group.name,
    ]),
  );
  const firstRoundKoCount = matches.filter(
    (match) =>
      match.phase === "knockout" &&
      (match.round === "round-of-16" ||
        match.round === "quarterfinal" ||
        match.round === "semifinal"),
  ).length;
  const classicCutoff = inferClassicCutoffFromKnockoutSize(firstRoundKoCount);
  const leagueMatches = matches.filter((match) => match.phase !== "knockout");
  const leagueStandingsPlayed = groups.flatMap((group) =>
    group.standings.map((row) => ({ played: row.played })),
  );
  const clComplete =
    isChampionsLeague &&
    league.leagueMatchesPerTeam != null &&
    isChampionsLeaguePhaseComplete({
      standings: leagueStandingsPlayed,
      matches: leagueMatches.map((match) => ({
        status: match.status,
        homeScore: match.homeScore,
        awayScore: match.awayScore,
      })),
      matchesPerTeam: league.leagueMatchesPerTeam,
    });
  const classicComplete =
    !isChampionsLeague &&
    groups.length > 0 &&
    groups.every(
      (group) =>
        group.standings.every((row) => row.played > 0) &&
        leagueMatches
          .filter((match) => match.groupId === group.id)
          .every((match) => match.status === "completed"),
    );
  const routeUrl = primary ? mapsSearchUrl(primary.location, primary.address) : null;
  const liveUrl = `${canonicalSiteUrl ?? getSiteUrl()}${primary?.livePublishedAt ? `/live/${primary.id}` : "/live"}`;
  const fieldCount = stage?.fields.length ?? 0;
  const matchCount = matches.filter((match) => match.status !== "cancelled").length;
  const todayBerlin = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(serverNowIso));
  const tournamentDate = primary?.date.slice(0, 10) ?? null;
  const upcomingFromLabel = upcomingMatchesFromLabel(nextMatches, (iso) =>
    iso ? formatBerlinClock(iso) : null,
  );
  const liveDayStatus = (() => {
    if (!primary || !tournamentDate) return "Live";
    if (tournamentDayFinished) return "Beendet";
    if (hasActiveLiveMatch) return "Turnier läuft";
    if (hasPausedMatch && !hasActiveLiveMatch) return "Spielpause";
    if (!hasLiveMatch && hasScheduledMatch && hasCompletedMatch) return "Spielpause";
    if (todayBerlin !== tournamentDate) {
      return todayBerlin < tournamentDate ? "Turnier angekündigt" : "Turniertag";
    }
    return hasScheduledMatch ? "Turnier beginnt demnächst" : "Turniertag";
  })();
  const hideScores = primary
    ? !tournamentScoringEnabled({
        competitionFormat: league.competitionFormat,
        ageGroup: primary.ageGroup,
        playFormat: primary.playFormat,
      })
    : false;
  const bambiniFieldBanner = (fieldId: string, match: TournamentMatchRecord|null, standalone = false) => {
    if (!hideScores || staleClock || !snapshotGeneratedAt) return null;
    const settings = data.bambiniSponsor?.fields[fieldId];
    if (!settings?.enabled) return null;
    return <BambiniSponsorLive key={fieldId} fieldId={fieldId} fieldLabel={fieldNameById.get(fieldId)??"Feld"} settings={settings} sponsors={sponsors} match={match} serverNowIso={serverNowIso} snapshotAt={snapshotGeneratedAt} standalone={standalone}/>;
  };
  const goalContent = (match: TournamentMatchRecord) => {
    if (hideScores) return match.status==="live" && match.fieldId && liveMatches.find(m=>m.fieldId===match.fieldId)?.id===match.id ? bambiniFieldBanner(match.fieldId,match) : null;
    const ticker = data.goalTicker;
    if (staleClock || !match.fieldId) return null;
    const home = resolveLiveTeam(teamMap, match.homeApplicationId, match.homeExternalTeamId ?? null);
    const away = resolveLiveTeam(teamMap, match.awayApplicationId, match.awayExternalTeamId ?? null);
    const goal = ticker && !ticker.disabledFieldIds.includes(match.fieldId) ? (()=>{
    const events = goalTickerForMatch(ticker,match.fieldId,match.id,match.status==="live"?match.liveHomeScore??0:match.homeScore,match.status==="live"?match.liveAwayScore??0:match.awayScore);
    return <GoalTickerContent key={match.id} events={events} settings={goalTickerFieldSettings(ticker,match.fieldId)} sponsors={sponsors} homeLabel={home?.label??"Heim"} awayLabel={away?.label??"Gast"} live={match.status==="live"} snapshotTimeIso={serverNowIso}/>;
    })() : null;
    const center = primary && isPilotTournament(primary.id,Date.parse(serverNowIso)) ? parseMatchCenter(data.matchCenter) : null;
    return center?.enabled && match.status==="live" && center.matchId===match.id && center.fieldId===match.fieldId && !!center.startedAt && !!match.actualStartedAt && Date.parse(center.startedAt)===Date.parse(match.actualStartedAt) ? <>{goal}<MatchCenterLive key={match.id+"-scenes"} snapshot={center} home={home?.label??"Heim"} away={away?.label??"Gast"} nowIso={serverNowIso} paused={!!match.pausedAt}/></> : goal;
  };

  const qualificationModel = hideScores
    ? buildLiveQualificationModel({
        mode: "none",
        cutoff: 0,
        standingsPlayed: [],
        phaseComplete: false,
      })
    : buildLiveQualificationModel({
        mode: isChampionsLeague
          ? "champions-league"
          : groups.length > 0 && hasKnockout
            ? "classic-groups"
            : "none",
        cutoff: isChampionsLeague ? (league.knockoutCutoff ?? 8) : classicCutoff,
        standingsPlayed: leagueStandingsPlayed,
        phaseComplete: isChampionsLeague ? clComplete : classicComplete,
        knockoutFixed: knockoutHasResults(matches),
      });
  const emptyPrimary = primaryMomentEmptyCopy({
    hasLive: hasLiveMatch,
    hasScheduled: hasScheduledMatch,
    hasCompleted: hasCompletedMatch,
    startTimeLabel: formatTimeDe(primary?.startTime ?? null),
  });
  const stickySections = [
    { id: "live-overview", label: "Übersicht", show: Boolean(primary) },
    { id: "live-now", label: "Live", show: hasLiveMatch || Boolean(primaryMoment.match) },
    { id: "live-schedule", label: "Spielplan", show: matches.length > 0 },
    {
      id: "live-table",
      label: "Tabelle",
      show: !hideScores && groups.length > 0,
    },
    { id: "live-ko", label: "K.-o.", show: !hideScores && hasKnockout },
    { id: "live-teams", label: "Teams", show: participants.length > 0 },
  ].filter((section) => section.show);

  const groupNameByParticipantId = new Map<string, string>();
  for (const entry of stage?.roster ?? []) {
    const id = entry.externalTeamId ?? entry.applicationId;
    const normalizedGroupName =
      leaguePhaseLabel === "Ligaphase" && (entry.groupName ?? "").trim()
        ? "Ligaphase"
        : (entry.groupName ?? "");
    if (entry.groupName) {
      groupNameByParticipantId.set(id, normalizedGroupName);
    } else if (entry.groupId) {
      groupNameByParticipantId.set(
        id,
        leaguePhaseLabel === "Ligaphase"
          ? "Ligaphase"
          : (groupNameById.get(entry.groupId) ?? "Gruppe"),
      );
    }
  }

  const previewBuildSha = buildSha !== undefined ? buildSha :
    process.env.VERCEL_ENV === "preview"
      ? (process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.VERCEL_GIT_COMMIT_REF ?? "preview").slice(
          0,
          7,
        )
      : null;

  return (
    <div className="min-w-0 max-w-full bg-surface">
      {/* Compact tournament context – not competing with primary match */}
      {primary ? (
        <section className="min-w-0 max-w-full border-b border-line bg-navy text-white">
          <Container
            className={cn(heroCompact ? "py-4 sm:py-5 lg:py-6" : "py-6 sm:py-8 lg:py-10")}
          >
            <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start lg:gap-8">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {tournamentDayFinished ? (
                    <span className={cn(LIVE_TYPO.badge, "bg-white/10 text-white")}>
                      {liveDayStatus}
                    </span>
                  ) : (
                    <span className={cn(LIVE_TYPO.badge, "bg-brand-yellow text-navy")}>
                      {hasLiveMatch ? (
                        <span
                          className="h-2 w-2 animate-pulse rounded-full bg-brand-red"
                          aria-hidden
                        />
                      ) : null}
                      {liveDayStatus}
                    </span>
                  )}
                  <span className={cn(LIVE_TYPO.badge, "bg-white/10 text-white")}>
                    {primary.ageGroup}
                  </span>
                </div>

                <h1
                  className={cn(
                    "font-display font-bold tracking-wide uppercase",
                    heroCompact
                      ? "mt-2.5 text-2xl sm:text-3xl"
                      : "mt-4 text-3xl sm:text-4xl lg:text-5xl",
                  )}
                >
                  {primary.name}
                </h1>
                <p
                  className={cn(
                    "text-white/75",
                    heroCompact ? "mt-2 text-[13px] sm:text-[14px]" : "mt-3 text-[14px] sm:text-[15px]",
                  )}
                >
                  {[
                    primary.birthYear ? `Jahrgang ${primary.birthYear}` : null,
                    formatDateDe(primary.date),
                    primary.location,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div
                  className={cn(
                    "flex flex-wrap gap-x-4 gap-y-1 text-white/80",
                    heroCompact ? "mt-2.5 text-[12px] sm:text-[13px]" : "mt-4 text-[13px] sm:text-[14px]",
                  )}
                >
                  {capacity ? (
                    <span>
                      {capacity.confirmedTeams}
                      {capacity.maxTeams != null ? ` / ${capacity.maxTeams}` : ""} Teams
                    </span>
                  ) : primary.confirmedTeams > 0 ? (
                    <span>{primary.confirmedTeams} Teams</span>
                  ) : null}
                  {fieldCount > 0 ? (
                    <span>
                      {fieldCount} {fieldCount === 1 ? "Feld" : "Felder"}
                    </span>
                  ) : null}
                  {matchCount > 0 ? <span>{matchCount} Spiele</span> : null}
                  {formatTimeDe(primary.endTime) ? (
                    <span>Ende {formatTimeDe(primary.endTime)}</span>
                  ) : null}
                </div>
              </div>

              <div className="flex min-w-0 flex-col gap-3 lg:items-stretch lg:pt-1">
                {sponsors.mainSponsor ? <MainSponsor sponsor={sponsors.mainSponsor} compact /> : null}
                {sponsors.partners.length > 0 ? <PartnerStrip partners={sponsors.partners} /> : null}
                <div className="flex flex-wrap gap-2 sm:gap-3 lg:justify-end">
                <Link
                  href={`/turniere/${primary.slug}`}
                  className="inline-flex h-11 items-center bg-brand-yellow px-5 text-[12px] font-semibold tracking-[0.08em] text-navy uppercase hover:bg-[#ffe066] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Zum Turnier →
                </Link>
                {showLiveSpielplanCta && primary.meinTurnierplanUrl ? (
                  <a
                    href={primary.meinTurnierplanUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center border border-white/35 px-5 text-[12px] font-semibold tracking-[0.08em] text-white uppercase hover:border-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
                  >
                    Externer Spielplan
                  </a>
                ) : null}
                </div>
              </div>
            </div>
            {previewBuildSha ? (
              <p
                className="mt-3 text-[10px] font-medium tracking-[0.08em] text-white/55 uppercase"
                data-live-build={previewBuildSha}
                data-live-env="preview"
              >
                Preview · 7.1.1 · {previewBuildSha}
              </p>
            ) : null}
          </Container>
        </section>
      ) : (
        <section className="bg-navy text-white">
          <Container className="py-14 sm:py-20">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-brand-yellow uppercase">
              Live
            </p>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-wide uppercase sm:text-5xl">
              Aktuell findet kein Turnier statt.
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-7 text-white/70">
              Hier erscheinen am Turniertag automatisch Spielplan, Ergebnisse und Tabellen.
            </p>
          </Container>
        </section>
      )}

      {primary ? <LiveStickyNav sections={stickySections} /> : null}

      <Container className="py-5 sm:py-8 lg:py-12">
        <div className="grid min-w-0 max-w-full gap-5 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-12">
          <div className="grid min-w-0 max-w-full gap-5 sm:gap-8 lg:gap-10">
            {todayAlso.length > 0 ? (
              <section>
                <SectionHeading>Heute außerdem</SectionHeading>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {todayAlso.map((tournament) => (
                    <SideTournamentCard
                      key={tournament.id}
                      tournament={tournament}
                      href={`/turniere/${tournament.slug}`}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {primary ? (
              <>
                <div
                  id="live-overview"
                  className="flex scroll-mt-20 flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
                >
                  <p className="text-[13px] text-muted">
                    Live-Ergebnisse und Tabellen
                  </p>
                  {refreshSlot ?? <LiveAutoRefresh
                    enabled={!tournamentDayFinished}
                    tournamentId={
                      primary.id === LIVE_MOBILE_ABNAHME_PUBLIC_ID ? null : primary.id
                    }
                    watchMessages={Boolean(primary.livePublishedAt)}
                    pollOnly={spectatorPollOnly}
                    intervalMs={spectatorPollOnly ? 60_000 : 45_000}
                  />}
                </div>

                {/* 1 Status/progress */}
                <LiveTournamentProgress
                  matches={matches}
                  plannedEndIso={timeModel?.summary.plannedTournamentEnd ?? null}
                  predictedEndIso={progressPredictedEnd}
                  delayMinutes={progressDelayMinutes}
                />

                {/* 2 Current match(es) — multi-live: equal cards under shared heading */}
                <section
                  id="live-now"
                  className="flex flex-col gap-4 scroll-mt-24 sm:scroll-mt-20"
                  aria-label={multiLive ? "Laufende Spiele" : "Hauptspiel"}
                  data-live-primary-section="true"
                >
                  {multiLive ? (
                    <>
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <SectionHeading>Läuft gerade</SectionHeading>
                      </div>
                      <div
                        className={cn(
                          "grid items-stretch gap-3",
                          liveMatches.length === 2
                            ? "sm:grid-cols-2"
                            : liveMatches.length === 3
                              ? "sm:grid-cols-2 xl:grid-cols-3"
                              : "sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4",
                        )}
                        data-live-simultaneous-fields={liveMatches.length}
                        data-live-equal-grid="true"
                      >
                        {liveMatches.map((match) => (
                          <LiveMatchCard
                            key={match.id}
                            match={displayMatch(match)}
                            eventContent={goalContent(match)}
                            home={resolveLiveTeam(
                              teamMap,
                              match.homeApplicationId,
                              match.homeExternalTeamId ?? null,
                            )}
                            away={resolveLiveTeam(
                              teamMap,
                              match.awayApplicationId,
                              match.awayExternalTeamId ?? null,
                            )}
                            variant="live"
                            fieldLabel={fieldLabel(match, fieldNameById)}
                            groupOrRoundLabel={groupOrRoundLabel(match, groupNameById)}
                            featured
                            equalMultiLive
                            hideScore={hideScores}
                            serverNowIso={staleClock ? undefined : serverNowIso}
                          />
                        ))}
                      </div>
                    </>
                  ) : primaryMoment.match ? (
                    <>
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <SectionHeading>
                          {primaryMoment.kind === "live"
                            ? primaryMoment.match.pausedAt
                              ? "Spiel pausiert"
                              : "Läuft gerade"
                            : "Nächstes Spiel"}
                        </SectionHeading>
                      </div>
                      <LiveMatchCard
                        match={displayMatch(primaryMoment.match)}
                        eventContent={goalContent(primaryMoment.match)}
                        home={resolveLiveTeam(
                          teamMap,
                          primaryMoment.match.homeApplicationId,
                          primaryMoment.match.homeExternalTeamId ?? null,
                        )}
                        away={resolveLiveTeam(
                          teamMap,
                          primaryMoment.match.awayApplicationId,
                          primaryMoment.match.awayExternalTeamId ?? null,
                        )}
                        variant={primaryMoment.kind === "live" ? "live" : "next"}
                        fieldLabel={fieldLabel(primaryMoment.match, fieldNameById)}
                        groupOrRoundLabel={groupOrRoundLabel(
                          primaryMoment.match,
                          groupNameById,
                        )}
                        featured
                        hideScore={hideScores}
                        serverNowIso={staleClock ? undefined : serverNowIso}
                      />
                    </>
                  ) : (
                    <div
                      className={cn(
                        "bg-white ring-1 ring-line",
                        heroCompact ? "p-4 sm:p-5" : "p-6 sm:p-8",
                      )}
                    >
                      <SectionHeading>{emptyPrimary.title}</SectionHeading>
                      <p className={cn(LIVE_TYPO.body, "mt-2 text-muted sm:mt-3")}>
                        {emptyPrimary.body}
                      </p>
                    </div>
                  )}
                </section>

                {hideScores && data.bambiniSponsor ? (stage?.fields??[]).filter(f=>!liveMatches.some(m=>m.fieldId===f.id)).map(f=>bambiniFieldBanner(f.id,latestCompletedOnField(matches,f.id),true)) : null}

                {/* 3 Next match(es) */}
                {nextMatches.length > 0 ? (
                  <section aria-label="Nächste Spiele">
                    <SectionHeading>
                      {primaryMoment.kind === "next" ? "Weitere Spiele" : "Nächste Spiele"}
                    </SectionHeading>
                    <p className="mt-2 text-[13px] text-muted">
                      {upcomingFromLabel
                        ? `Kommende Partien ab ${upcomingFromLabel}`
                        : "Nur noch nicht gestartete Spiele"}
                    </p>
                    <div className="mt-4 grid gap-3">
                      {nextMatches.map((match) => (
                        <LiveMatchCard
                          key={match.id}
                          match={displayMatch(match)}
                          home={resolveLiveTeam(
                            teamMap,
                            match.homeApplicationId,
                            match.homeExternalTeamId ?? null,
                          )}
                          away={resolveLiveTeam(
                            teamMap,
                            match.awayApplicationId,
                            match.awayExternalTeamId ?? null,
                          )}
                          variant="next"
                          fieldLabel={fieldLabel(match, fieldNameById)}
                          groupOrRoundLabel={groupOrRoundLabel(match, groupNameById)}
                          hideScore={hideScores}
                          serverNowIso={staleClock ? undefined : serverNowIso}
                        />
                      ))}
                    </div>
                  </section>
                ) : null}

                {/* 4 Meine Mannschaft */}
                {participants.length > 0 ? (
                  <div id="live-teams" className="scroll-mt-20">
                    <FavoriteTeamsPanel
                      tournamentId={primary.id}
                      participants={participants}
                      matches={matches}
                      groups={groups}
                      fields={stage?.fields ?? []}
                      hideScores={hideScores}
                      qualificationCutoff={
                        qualificationModel.showMarks ? qualificationModel.cutoff : null
                      }
                    />
                  </div>
                ) : null}

                {/* 6 Letzte Ergebnisse (5 Weitere Spiele = next section above when primary is next) */}
                {!hideScores && recentResults.length > 0 ? (
                  <section>
                    <SectionHeading>Letzte Ergebnisse</SectionHeading>
                    <div className="mt-4 grid gap-3">
                      {recentResults.map((match) => (
                        <LiveMatchCard
                          key={match.id}
                          match={match}
                          eventContent={goalContent(match)}
                          home={resolveLiveTeam(
                            teamMap,
                            match.homeApplicationId,
                            match.homeExternalTeamId ?? null,
                          )}
                          away={resolveLiveTeam(
                            teamMap,
                            match.awayApplicationId,
                            match.awayExternalTeamId ?? null,
                          )}
                          variant="completed"
                          fieldLabel={fieldLabel(match, fieldNameById)}
                          groupOrRoundLabel={groupOrRoundLabel(match, groupNameById)}
                          hideScore={hideScores}
                        />
                      ))}
                    </div>
                  </section>
                ) : null}

                {matches.length > 0 ? (
                  <LiveSchedulePanel
                    matches={matches.map(displayMatch)}
                    teamMap={teamMap}
                    fieldNameById={fieldNameById}
                    groupNameById={groupNameById}
                    participants={participants}
                    fields={stage?.fields ?? []}
                    hideScores={hideScores}
                    serverNowIso={staleClock ? undefined : serverNowIso}
                  />
                ) : null}

                {!hideScores && groups.length > 0 ? (
                  <section id="live-table" className="scroll-mt-20">
                    <SectionHeading>{qualificationModel.tableTitle}</SectionHeading>
                    {qualificationModel.legend ? (
                      <p className="mt-2 text-[13px] text-muted">{qualificationModel.legend}</p>
                    ) : null}
                    <div
                      className={cn(
                        "mt-4 grid gap-4",
                        groups.length > 1 && "md:grid-cols-2",
                      )}
                    >
                      {groups.map((group) => (
                        <article key={group.id} className="min-w-0 max-w-full bg-white p-4 ring-1 ring-line sm:p-5">
                          <h3 className="font-display text-base font-bold tracking-wide text-ink uppercase sm:text-lg">
                            {leaguePhaseLabel === "Ligaphase" ? "Ligaphase" : group.name}
                          </h3>
                          {group.standings.length > 0 ? (
                            <div className="mt-4 min-w-0 max-w-full overflow-x-auto">
                            <table className="w-full min-w-0 text-left text-[12px] sm:text-[14px]">
                              <thead>
                                <tr className="text-[11px] tracking-[0.08em] text-muted uppercase">
                                  <th className="pb-2 pr-2 font-semibold">Pl</th>
                                  <th className="pb-2 pr-2 font-semibold">Team</th>
                                  <th className="pb-2 pr-1 sm:pr-2 font-semibold">
                                    Sp
                                  </th>
                                  <th className="hidden pb-2 pr-2 font-semibold lg:table-cell">S</th>
                                  <th className="hidden pb-2 pr-2 font-semibold lg:table-cell">U</th>
                                  <th className="hidden pb-2 pr-2 font-semibold lg:table-cell">N</th>
                                  <th className="pb-2 pr-1 sm:pr-2 font-semibold">
                                    Tore
                                  </th>
                                  <th className="pb-2 pr-1 sm:pr-2 font-semibold">
                                    TD
                                  </th>
                                  <th className="pb-2 font-semibold">Pkt</th>
                                </tr>
                              </thead>
                              <tbody>
                                {group.standings.map((row) => {
                                  const mark = liveRowQualification({
                                    rank: row.rank,
                                    model: qualificationModel,
                                  });
                                  const boundary =
                                    qualificationModel.showMarks &&
                                    row.rank === qualificationModel.cutoff;
                                  return (
                                  <tr
                                    key={`${group.id}-${row.team.id}`}
                                    className={qualificationRowClassName(mark, boundary)}
                                  >
                                    <td className="py-2.5 pr-2 tabular-nums font-semibold text-ink">
                                      {row.rank}
                                    </td>
                                    <td className="min-w-0 py-2.5 pr-1 sm:pr-2">
                                      <div className="flex min-w-0 items-center gap-1 sm:gap-2">
                                        <span className="hidden sm:inline-flex"><ParticipantClubLogo
                                          logoUrl={row.team.logoUrl}
                                          clubName={row.team.clubName}
                                          size="sm"
                                        /></span>
                                        <div className="min-w-0 break-words font-medium text-ink">
                                          {row.team.label}
                                          <details className="mt-0.5 text-[10px] font-normal text-muted lg:hidden">
                                            <summary className="cursor-pointer">S/U/N</summary>
                                            {row.won}/{row.drawn}/{row.lost}
                                          </details>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-2.5 pr-1 sm:pr-2 tabular-nums text-ink">
                                      {row.played}
                                    </td>
                                    <td className="hidden py-2.5 pr-2 tabular-nums text-ink lg:table-cell">
                                      {row.won}
                                    </td>
                                    <td className="hidden py-2.5 pr-2 tabular-nums text-ink lg:table-cell">
                                      {row.drawn}
                                    </td>
                                    <td className="hidden py-2.5 pr-2 tabular-nums text-ink lg:table-cell">
                                      {row.lost}
                                    </td>
                                    <td className="py-2.5 pr-1 sm:pr-2 whitespace-nowrap tabular-nums text-ink">
                                      {row.goalsFor}:{row.goalsAgainst}
                                    </td>
                                    <td className="py-2.5 pr-1 sm:pr-2 tabular-nums text-ink">
                                      {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                                    </td>
                                    <td className="py-2.5 tabular-nums font-semibold text-ink">
                                      {row.points}
                                    </td>
                                  </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                            </div>
                          ) : (
                            <ul className="mt-3 grid gap-2">
                              {group.teams.map((team) => (
                                <li
                                  key={team.id}
                                  className="flex items-center gap-2 text-[14px] text-ink"
                                >
                                  <ParticipantClubLogo
                                    logoUrl={team.logoUrl}
                                    clubName={team.clubName}
                                    size="sm"
                                  />
                                  <span className="line-clamp-1">{team.label}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </article>
                      ))}
                    </div>
                  </section>
                ) : null}

                {!hideScores && hasKnockout ? (
                  <div id="live-ko" className="min-w-0 max-w-full scroll-mt-20">
                    <KnockoutBracketToggle
                      bracketRounds={knockoutBracketRounds}
                      listRounds={knockoutRounds}
                      placements={knockoutPlacements}
                      numberEntries={[]}
                      heading="K.-o.-Runde"
                      description="Darstellung aus dem gespeicherten Turnierbaum – ohne neue Paarungen."
                    />
                  </div>
                ) : null}

                {participants.length > 0 ? (
                  <section>
                    <SectionHeading>Teilnehmer</SectionHeading>
                    <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                      {participants.map((team) => {
                        const next = nextMatchForParticipant(matches, team.id);
                        const nextHint = next
                          ? [
                              "Nächstes Spiel",
                              formatBerlinClock(next.scheduledAt),
                              fieldLabel(next, fieldNameById),
                            ]
                              .filter(Boolean)
                              .join(" · ")
                          : null;
                        return (
                          <ParticipantCard
                            key={team.id}
                            team={team}
                            groupName={groupNameByParticipantId.get(team.id) ?? null}
                            nextHint={nextHint}
                          />
                        );
                      })}
                    </ul>
                  </section>
                ) : null}

                {/* Venue – after matches/tables on mobile */}
                <section className="lg:hidden">
                  <SectionHeading>Auf der Anlage</SectionHeading>
                  <div className="mt-4 bg-white p-5 ring-1 ring-line">
                    {nonempty(primary.location) ? (
                      <p className="inline-flex items-start gap-2 text-[15px] text-ink">
                        <IconPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-yellow" />
                        <span>
                          {primary.location}
                          {nonempty(primary.address) ? (
                            <>
                              <br />
                              <span className="text-muted">{primary.address}</span>
                            </>
                          ) : null}
                        </span>
                      </p>
                    ) : (
                      <p className={LIVE_TYPO.meta}>Ort wird noch bekannt gegeben.</p>
                    )}
                    {fieldCount > 0 ? (
                      <p className={cn(LIVE_TYPO.meta, "mt-3")}>
                        Felder:{" "}
                        {(stage?.fields ?? []).map((field) => field.name).join(" · ")}
                      </p>
                    ) : null}
                    {routeUrl ? (
                      <a
                        href={routeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex h-11 items-center border border-line px-4 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase hover:border-navy/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
                      >
                        Route öffnen
                      </a>
                    ) : null}
                  </div>
                </section>

                <div className="lg:hidden">
                  <SectionHeading>Teilen</SectionHeading>
                  <LiveShareActions
                    className="mt-4"
                    url={liveUrl}
                    title={`${primary.name} live – VfL Tournament Hub`}
                  />
                </div>
              </>
            ) : (
              <section>
                <SectionHeading>Nächste Turniere</SectionHeading>
                {upcoming.length === 0 ? (
                  <p className="mt-4 text-[15px] text-muted">
                    Aktuell sind keine kommenden Turniere geplant.
                  </p>
                ) : (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {upcoming.map((tournament) => (
                      <SideTournamentCard
                        key={tournament.id}
                        tournament={tournament}
                        href={`/turniere/${tournament.slug}`}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>

          <aside className="grid gap-8 lg:sticky lg:top-6">
            {primary ? (
              <>
                <section className="hidden lg:block">
                  <SectionHeading>Teilen</SectionHeading>
                  <LiveShareActions
                    className="mt-4"
                    url={liveUrl}
                    title={`${primary.name} live – VfL Tournament Hub`}
                  />
                </section>

                <section className="hidden lg:block">
                  <SectionHeading>Auf der Anlage</SectionHeading>
                  <div className="mt-4 bg-white p-5 ring-1 ring-line">
                    {nonempty(primary.location) ? (
                      <p className="inline-flex items-start gap-2 text-[15px] text-ink">
                        <IconPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-yellow" />
                        <span>
                          {primary.location}
                          {nonempty(primary.address) ? (
                            <>
                              <br />
                              <span className="text-muted">{primary.address}</span>
                            </>
                          ) : null}
                        </span>
                      </p>
                    ) : (
                      <p className={LIVE_TYPO.meta}>Ort wird noch bekannt gegeben.</p>
                    )}
                    {fieldCount > 0 ? (
                      <p className={cn(LIVE_TYPO.meta, "mt-3")}>
                        Felder:{" "}
                        {(stage?.fields ?? []).map((field) => field.name).join(" · ")}
                      </p>
                    ) : null}
                    {routeUrl ? (
                      <a
                        href={routeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex h-11 items-center border border-line px-4 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase hover:border-navy/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
                      >
                        Route öffnen
                      </a>
                    ) : null}
                  </div>
                </section>

                {upcoming.length > 0 ? (
                  <section>
                    <SectionHeading>Kommende Turniere</SectionHeading>
                    <div className="mt-3 grid gap-3">
                      {upcoming.map((tournament) => (
                        <SideTournamentCard
                          key={tournament.id}
                          tournament={tournament}
                          href={`/turniere/${tournament.slug}`}
                        />
                      ))}
                    </div>
                  </section>
                ) : null}
              </>
            ) : null}

            {past.length > 0 ? (
              <section>
                <SectionHeading>Vergangene Turniere</SectionHeading>
                <div className="mt-3 grid gap-3">
                  {past.map((tournament) => (
                    <SideTournamentCard
                      key={tournament.id}
                      tournament={tournament}
                      href={`/turniere/${tournament.slug}`}
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </aside>
        </div>
      </Container>
    </div>
  );
}

