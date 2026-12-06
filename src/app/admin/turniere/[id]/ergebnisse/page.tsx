import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TournamentAdminChrome } from "@/components/admin/TournamentAdminChrome";
import { TournamentResultsBoard } from "@/components/admin/TournamentResultsBoard";
import { TournamentQuickControl } from "@/components/admin/control/TournamentQuickControl";
import {
  getAdminTournamentById,
  getAdminTournamentBySlug,
} from "@/lib/db/admin-queries";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { isResultResetReady } from "@/lib/db/result-reset-actions";
import { isAdminLiveControlReady } from "@/lib/db/admin-live-actions";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { getAdminLifecyclePanelModel } from "@/lib/db/tournament-lifecycle-admin";
import { getTournamentParticipants } from "@/lib/db/tournament-participants-queries";
import { buildControlHqModel } from "@/lib/control/control-hq-model";
import { RESULTS_BOARD_MIGRATION_UNAVAILABLE_MESSAGE } from "@/lib/control/migration-unavailable";
import { scheduleParticipantId, teamLabelsFromParticipants } from "@/lib/schedule/admin";
import { resolveTournamentMode } from "@/lib/schedule/tournament-navigation";
import { deriveTeamDisplayName } from "@/lib/schedule/team-display-name";

type ResultsPageProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

async function loadTournament(idOrSlug: string) {
  return (
    (await getAdminTournamentById(idOrSlug)) ??
    (await getAdminTournamentBySlug(idOrSlug))
  );
}

export async function generateMetadata({ params }: ResultsPageProps): Promise<Metadata> {
  const { id } = await params;
  const tournament = await loadTournament(id);
  return { title: tournament ? `Ergebnisse · ${tournament.name}` : "Ergebnisse" };
}

export default async function AdminTournamentResultsPage({ params }: ResultsPageProps) {
  const { id } = await params;
  const tournament = await loadTournament(id);

  if (!tournament) {
    notFound();
  }

  const [stage, lifecycle, leagueConfig, rosterParticipants, resultResetReady, liveControlReady] =
    await Promise.all([
      getAdminTournamentStage(tournament.id),
      getAdminLifecyclePanelModel(tournament.id),
      readStoredLeagueScheduleConfig(tournament.id),
      getTournamentParticipants(tournament.id),
      isResultResetReady(),
      isAdminLiveControlReady(),
    ]);
  // P0/§I: use the SAME roster label source as the schedule/cockpit/public views
  // (team name wins over a fabricated "Verein" club) so names are consistent.
  const teamLabels = teamLabelsFromParticipants(rosterParticipants);
  const teamMarks = Object.fromEntries(
    rosterParticipants.flatMap((participant) => {
      const id = scheduleParticipantId(participant);
      if (!id) return [];
      return [
        [
          id,
          {
            label:
              teamLabels[id] ??
              deriveTeamDisplayName({
                clubName: participant.clubName,
                teamName: participant.teamName,
              }),
            logoUrl: participant.logoUrl,
            clubName: participant.clubName,
          },
        ],
      ];
    }),
  );
  const mode = resolveTournamentMode({
    competitionFormat: leagueConfig.status === "ok" ? leagueConfig.competitionFormat : null,
    groupCount: stage.groups.length,
    ageGroup: tournament.ageGroup,
    playFormat: tournament.playFormat,
  });
  const tournamentCompleted =
    tournament.status === "completed" || lifecycle.model?.effective === "completed";
  const quickControlModel = stage.ready
    ? buildControlHqModel({
        tournamentId: tournament.id,
        fields: stage.fields,
        matches: stage.matches,
        teamLabels,
        mode,
      })
    : null;

  return (
    <TournamentAdminChrome
      tournament={tournament}
      lifecycle={lifecycle.model}
      mode={mode}
      current="results"
    >
      {!stage.ready ? (
        <p className="border border-line bg-white px-5 py-4 text-[14px] text-muted">
          {RESULTS_BOARD_MIGRATION_UNAVAILABLE_MESSAGE}
        </p>
      ) : (
        <div className="grid gap-5">
          {quickControlModel ? (
            <TournamentQuickControl
              model={quickControlModel}
              matches={stage.matches}
              teamMarks={teamMarks}
              realtimeEnabled={!tournamentCompleted}
              liveControlReady={liveControlReady}
              serverNowIso={new Date().toISOString()}
              tournamentCompleted={tournamentCompleted}
            />
          ) : null}
          <TournamentResultsBoard
            tournamentId={tournament.id}
            groups={stage.groups}
            fields={stage.fields}
            matches={stage.matches}
            memberIdsByGroupId={stage.memberIdsByGroupId}
            teamLabels={teamLabels}
            teamMarks={teamMarks}
            tournamentCompleted={tournamentCompleted}
            canResetResults={resultResetReady}
            liveControlReady={liveControlReady}
          />
        </div>
      )}
    </TournamentAdminChrome>
  );
}
