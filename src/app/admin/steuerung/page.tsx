import type { Metadata } from "next";
import type { ReactNode } from "react";
import { TournamentControlCenter } from "@/components/admin/TournamentControlCenter";
import { TournamentControlCenterPanels } from "@/components/admin/TournamentControlCenterPanels";
import { getAuthSession } from "@/lib/auth/session";
import { canManageSystem } from "@/lib/auth/roles";
import {
  getAdminTournamentById,
  listAdminTournamentRecords,
} from "@/lib/db/admin-queries";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { isAdminLiveControlReady } from "@/lib/db/admin-live-actions";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { getAdminLifecyclePanelModel } from "@/lib/db/tournament-lifecycle-admin";
import { getTournamentParticipants } from "@/lib/db/tournament-participants-queries";
import {
  listHelperTokenRevealsAction,
  listHelperTokens,
} from "@/lib/db/helper-token-actions";
import { buildControlHqModel } from "@/lib/control/control-hq-model";
import { isHelperServiceConfigured } from "@/lib/control/helper-service-config";
import { hasEffectivePermission } from "@/lib/rbac/admin-access";
import { loadUserAuthorization } from "@/lib/rbac/queries";
import { scheduleParticipantId, teamLabelsFromParticipants } from "@/lib/schedule/admin";
import { resolveTournamentMode } from "@/lib/schedule/tournament-navigation";
import { deriveTeamDisplayName } from "@/lib/schedule/team-display-name";
import { TOURNAMENT_TIME_ZONE } from "@/lib/schedule/datetime";
import type { ControlCenterTournament } from "@/lib/admin/tournament-control-filters";

export const metadata: Metadata = {
  title: "Turniersteuerung",
};

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ tournament?: string }>;
};

function berlinTodayIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TOURNAMENT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export default async function AdminTournamentControlCenterPage({
  searchParams,
}: PageProps) {
  const params = await searchParams;
  const selectedId = params.tournament?.trim() || null;

  const [tournaments, session] = await Promise.all([
    listAdminTournamentRecords(),
    getAuthSession(),
  ]);
  const authorization = session
    ? await loadUserAuthorization(session.user.id)
    : { permissions: [] as const };
  const permissionSet = new Set(authorization.permissions);
  const isSuperAdmin = session ? canManageSystem(session.user.role) : false;
  const capabilities = {
    canManageTournaments: hasEffectivePermission(
      permissionSet,
      "tournaments.manage",
      isSuperAdmin,
    ),
    canViewApplications: hasEffectivePermission(
      permissionSet,
      "applications.view",
      isSuperAdmin,
    ),
  };

  const list: ControlCenterTournament[] = tournaments.map((tournament) => ({
    id: tournament.id,
    slug: tournament.slug,
    name: tournament.name,
    ageGroup: tournament.ageGroup,
    date: tournament.date,
    status: tournament.status,
    livePublishedAt: tournament.livePublishedAt,
    archivedAt: tournament.archivedAt,
  }));

  let detailSlot: ReactNode = null;

  if (selectedId) {
    const tournament =
      (await getAdminTournamentById(selectedId)) ??
      tournaments.find((item) => item.id === selectedId) ??
      null;

    if (tournament) {
      const [
        stage,
        lifecycle,
        leagueConfig,
        rosterParticipants,
        liveControlReady,
      ] = await Promise.all([
        getAdminTournamentStage(tournament.id),
        getAdminLifecyclePanelModel(tournament.id),
        readStoredLeagueScheduleConfig(tournament.id),
        getTournamentParticipants(tournament.id),
        isAdminLiveControlReady(),
      ]);

      const helperTokens = stage.ready
        ? await listHelperTokens(tournament.id)
        : { tokens: [], error: null };
      const helperReveals = stage.ready
        ? await listHelperTokenRevealsAction(tournament.id)
        : { reveals: [], error: null };

      const teamLabels = teamLabelsFromParticipants(rosterParticipants);
      const teamMarks = Object.fromEntries(
        rosterParticipants.flatMap((participant) => {
          const participantId = scheduleParticipantId(participant);
          if (!participantId) return [];
          return [
            [
              participantId,
              {
                label:
                  teamLabels[participantId] ??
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
        competitionFormat:
          leagueConfig.status === "ok" ? leagueConfig.competitionFormat : null,
        groupCount: stage.groups.length,
        ageGroup: tournament.ageGroup,
        playFormat: tournament.playFormat,
      });
      const tournamentCompleted =
        tournament.status === "completed" ||
        lifecycle.model?.effective === "completed";
      const realtimeEnabled =
        tournament.status !== "completed" &&
        lifecycle.model?.effective !== "completed";
      const model = stage.ready
        ? buildControlHqModel({
            tournamentId: tournament.id,
            fields: stage.fields,
            matches: stage.matches,
            teamLabels,
            mode,
          })
        : null;

      detailSlot = (
        <TournamentControlCenterPanels
          model={model}
          stageReady={stage.ready}
          matches={stage.matches}
          teamMarks={teamMarks}
          fields={stage.fields.map((field) => ({
            id: field.id,
            name: field.name,
          }))}
          tokens={helperTokens.tokens}
          reveals={helperReveals.reveals}
          helperLoadError={helperTokens.error ?? helperReveals.error}
          helperServiceAvailable={isHelperServiceConfigured()}
          realtimeEnabled={realtimeEnabled}
          liveControlReady={liveControlReady}
          tournamentCompleted={tournamentCompleted}
          serverNowIso={new Date().toISOString()}
        />
      );
    }
  }

  return (
    <TournamentControlCenter
      tournaments={list}
      selectedId={selectedId}
      todayIso={berlinTodayIso()}
      capabilities={capabilities}
      detailSlot={detailSlot}
    />
  );
}
