import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TournamentAdminChrome } from "@/components/admin/TournamentAdminChrome";
import { TournamentKnockoutBoard } from "@/components/admin/TournamentKnockoutBoard";
import {
  getAdminTournamentById,
  getAdminTournamentBySlug,
} from "@/lib/db/admin-queries";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { getAdminLifecyclePanelModel } from "@/lib/db/tournament-lifecycle-admin";
import { getTournamentParticipants } from "@/lib/db/tournament-participants-queries";
import { teamLabelsFromParticipants } from "@/lib/schedule/admin";
import { resolveTournamentMode } from "@/lib/schedule/tournament-navigation";

type KnockoutPageProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

async function loadTournament(idOrSlug: string) {
  return (
    (await getAdminTournamentById(idOrSlug)) ??
    (await getAdminTournamentBySlug(idOrSlug))
  );
}

export async function generateMetadata({ params }: KnockoutPageProps): Promise<Metadata> {
  const { id } = await params;
  const tournament = await loadTournament(id);
  return { title: tournament ? `KO-Runde · ${tournament.name}` : "KO-Runde" };
}

export default async function AdminTournamentKnockoutPage({ params }: KnockoutPageProps) {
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
  const leagueSchedule =
    leagueConfig.status === "ok" &&
    leagueConfig.competitionFormat === "champions-league" &&
    leagueConfig.leagueMatchesPerTeam != null &&
    leagueConfig.knockoutCutoff != null
      ? {
          matchesPerTeam: leagueConfig.leagueMatchesPerTeam,
          knockoutCutoff: leagueConfig.knockoutCutoff,
        }
      : null;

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
      current="knockout"
    >
      {!stage.ready ? (
        <p className="border border-line bg-white px-5 py-4 text-[14px] text-muted">
          Die Datenbank ist noch nicht eingerichtet. Bitte die SQL-Migration im Supabase SQL
          Editor ausführen.
        </p>
      ) : (
        <TournamentKnockoutBoard
          tournament={tournament}
          groups={stage.groups}
          fields={stage.fields}
          matches={stage.matches}
          memberIdsByGroupId={stage.memberIdsByGroupId}
          participants={participants}
          teamLabels={teamLabelsFromParticipants(participants)}
          leagueSchedule={leagueSchedule}
        />
      )}
    </TournamentAdminChrome>
  );
}
