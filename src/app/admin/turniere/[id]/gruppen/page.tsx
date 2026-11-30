import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TournamentAdminChrome } from "@/components/admin/TournamentAdminChrome";
import { TournamentGroupsBoard } from "@/components/admin/TournamentGroupsBoard";
import {
  getAdminTournamentById,
  getAdminTournamentBySlug,
} from "@/lib/db/admin-queries";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { getAdminLifecyclePanelModel } from "@/lib/db/tournament-lifecycle-admin";
import { getTournamentParticipants } from "@/lib/db/tournament-participants-queries";
import { resolveTournamentMode } from "@/lib/schedule/tournament-navigation";

type GroupsPageProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

async function loadTournament(idOrSlug: string) {
  return (
    (await getAdminTournamentById(idOrSlug)) ??
    (await getAdminTournamentBySlug(idOrSlug))
  );
}

export async function generateMetadata({ params }: GroupsPageProps): Promise<Metadata> {
  const { id } = await params;
  const tournament = await loadTournament(id);
  return { title: tournament ? `Gruppen · ${tournament.name}` : "Gruppen" };
}

export default async function AdminTournamentGroupsPage({ params }: GroupsPageProps) {
  const { id } = await params;
  const tournament = await loadTournament(id);

  if (!tournament) {
    notFound();
  }

  const [stage, participants, lifecycle, leagueConfig] = await Promise.all([
    getAdminTournamentStage(tournament.id),
    getTournamentParticipants(tournament.id),
    getAdminLifecyclePanelModel(tournament.id),
    readStoredLeagueScheduleConfig(tournament.id),
  ]);
  const mode = resolveTournamentMode({
    competitionFormat: leagueConfig.status === "ok" ? leagueConfig.competitionFormat : null,
    groupCount: stage.groups.length,
    ageGroup: tournament.ageGroup,
    playFormat: tournament.playFormat,
  });

  return (
    <TournamentAdminChrome
      tournament={tournament}
      lifecycle={lifecycle.model}
      mode={mode}
      current="groups"
    >
      {!stage.ready ? (
        <p className="border border-line bg-white px-5 py-4 text-[14px] text-muted">
          Die Datenbank ist noch nicht eingerichtet. Bitte die SQL-Migration im Supabase SQL
          Editor ausführen.
        </p>
      ) : (
        <TournamentGroupsBoard
          tournamentId={tournament.id}
          participants={participants}
          groups={stage.groups}
          groupIdByParticipantId={stage.groupIdByApplicationId}
          hasMatches={stage.matches.length > 0}
          matchCountByGroupId={Object.fromEntries(
            stage.groups.map((group) => [
              group.id,
              stage.matches.filter((match) => match.groupId === group.id).length,
            ]),
          )}
          tournamentCompleted={
            tournament.status === "completed" || lifecycle.model?.effective === "completed"
          }
        />
      )}
    </TournamentAdminChrome>
  );
}
