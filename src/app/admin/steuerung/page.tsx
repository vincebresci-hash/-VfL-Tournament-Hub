import type { Metadata } from "next";
import type { ComponentProps, ReactNode } from "react";
import { redirect } from "next/navigation";
import { TournamentControlCenter } from "@/components/admin/TournamentControlCenter";
import { TournamentControlCenterPanels } from "@/components/admin/TournamentControlCenterPanels";
import { getAuthSession } from "@/lib/auth/session";
import { canManageSystem } from "@/lib/auth/roles";
import {
  getAdminTournamentById,
  listAdminTournamentRecords,
  listTournamentMatchOpsSignals,
} from "@/lib/db/admin-queries";
import {
  berlinTodayIso as berlinTodayIsoReadiness,
  listTournamentReadiness,
} from "@/lib/db/tournament-readiness-queries";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { isAdminLiveControlReady } from "@/lib/db/admin-live-actions";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { getAdminLifecyclePanelModel } from "@/lib/db/tournament-lifecycle-admin";
import { getTournamentParticipants } from "@/lib/db/tournament-participants-queries";
import {
  listHelperTokenRevealsAction,
  listHelperTokens,
} from "@/lib/db/helper-token-actions";
import { buildControlKnockoutPreparation } from "@/lib/control/control-knockout-preparation";
import { buildControlHqModel } from "@/lib/control/control-hq-model";
import {
  helperServiceUnavailableMessage,
  isHelperServiceConfigured,
} from "@/lib/control/helper-service-config";
import { hasEffectivePermission } from "@/lib/rbac/admin-access";
import { loadUserAuthorization } from "@/lib/rbac/queries";
import { scheduleParticipantId, teamLabelsFromParticipants } from "@/lib/schedule/admin";
import { resolveTournamentMode } from "@/lib/schedule/tournament-navigation";
import { deriveTeamDisplayName } from "@/lib/schedule/team-display-name";
import { TOURNAMENT_TIME_ZONE } from "@/lib/schedule/datetime";
import {
  buildControlCenterTournament,
  filterControlCenterTournaments,
  DEFAULT_CONTROL_CENTER_FILTERS,
  type ControlCenterTournament,
} from "@/lib/admin/tournament-control-filters";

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
  const requestedId = params.tournament?.trim() || null;
  const todayIso = berlinTodayIso();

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

  const tournamentIds = tournaments.map((tournament) => tournament.id);
  const matchOps = await listTournamentMatchOpsSignals(tournamentIds);
  const now = new Date();
  const readinessById = await listTournamentReadiness({
    tournamentIds,
    todayIso: berlinTodayIsoReadiness(now),
    nowIso: now.toISOString(),
  });

  const list: ControlCenterTournament[] = tournaments.map((tournament) => {
    const ops = matchOps.get(tournament.id) ?? {
      runningMatchCount: 0,
      pausedMatchCount: 0,
    };
    return buildControlCenterTournament({
      id: tournament.id,
      slug: tournament.slug,
      name: tournament.name,
      ageGroup: tournament.ageGroup,
      date: tournament.date,
      startTime: tournament.startTime,
      status: tournament.status,
      livePublishedAt: tournament.livePublishedAt,
      archivedAt: tournament.archivedAt,
      runningMatchCount: ops.runningMatchCount,
      pausedMatchCount: ops.pausedMatchCount,
    });
  });

  const defaultVisible = filterControlCenterTournaments(
    list,
    DEFAULT_CONTROL_CENTER_FILTERS,
    todayIso,
  );

  const selectedId =
    requestedId && list.some((item) => item.id === requestedId)
      ? requestedId
      : (defaultVisible[0]?.id ?? null);

  // Stable URL: auto-select first matching when param missing/invalid.
  if (!requestedId && selectedId) {
    redirect(`/admin/steuerung?tournament=${encodeURIComponent(selectedId)}`);
  }
  if (requestedId && !list.some((item) => item.id === requestedId) && selectedId) {
    redirect(`/admin/steuerung?tournament=${encodeURIComponent(selectedId)}`);
  }

  // Load detail data without constructing JSX inside try/catch (eslint react-hooks/error-boundaries).
  type DetailPanelsProps = ComponentProps<typeof TournamentControlCenterPanels>;
  let detailProps: DetailPanelsProps | null = null;
  let detailLoadError: string | null = null;

  if (selectedId) {
    try {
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

        const koPreparation = buildControlKnockoutPreparation({
          stage,
          config: leagueConfig,
          locked: tournamentCompleted || tournament.archivedAt != null,
        });
        const helperConfigured = isHelperServiceConfigured();

        detailProps = {
          tournamentId: tournament.id,
          model,
          knockoutPreparation: koPreparation ? {
            tournamentId: tournament.id,
            ageGroup: tournament.ageGroup,
            model: koPreparation,
            canManage: hasEffectivePermission(permissionSet, "results.manage", isSuperAdmin),
            previewReadOnly: process.env.VERCEL_ENV === "preview",
          } : null,
          stageReady: stage.ready,
          matches: stage.matches,
          teamMarks,
          fields: stage.fields.map((field) => ({
            id: field.id,
            name: field.name,
          })),
          tokens: helperTokens.tokens,
          reveals: helperReveals.reveals,
          helperLoadError: helperTokens.error ?? helperReveals.error,
          helperServiceAvailable: helperConfigured,
          helperServiceMessage: helperConfigured
            ? null
            : helperServiceUnavailableMessage(),
          realtimeEnabled,
          liveControlReady,
          tournamentCompleted,
          serverNowIso: new Date().toISOString(),
        };
      }
    } catch {
      detailLoadError =
        "Steuerungsdaten für dieses Turnier konnten nicht geladen werden. Bitte erneut versuchen oder ein anderes Turnier wählen.";
    }
  }

  let detailSlot: ReactNode = null;
  if (detailLoadError && selectedId) {
    detailSlot = (
      <TournamentControlCenterPanels
        tournamentId={selectedId}
        model={null}
        stageReady={false}
        matches={[]}
        teamMarks={{}}
        fields={[]}
        tokens={[]}
        reveals={[]}
        helperLoadError={null}
        helperServiceAvailable={false}
        realtimeEnabled={false}
        liveControlReady={false}
        tournamentCompleted={false}
        serverNowIso={new Date().toISOString()}
        loadError={detailLoadError}
      />
    );
  } else if (detailProps) {
    detailSlot = <TournamentControlCenterPanels {...detailProps} />;
  }

  return (
    <TournamentControlCenter
      tournaments={list}
      selectedId={selectedId}
      todayIso={todayIso}
      capabilities={capabilities}
      detailSlot={detailSlot}
      readinessById={readinessById}
    />
  );
}
