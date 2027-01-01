import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TournamentAdminChrome } from "@/components/admin/TournamentAdminChrome";
import { HelperTokenPanel } from "@/components/admin/control/HelperTokenPanel";
import { ControlTimePanel } from "@/components/admin/control/ControlTimePanel";
import { GroupAutoFinishPanel } from "@/components/admin/control/GroupAutoFinishPanel";
import { getGroupAutoFinishSetting } from "@/lib/db/group-auto-finish-actions";
import { ControlAssistantPanel } from "@/components/admin/control/ControlAssistantPanel";
import { LiveMessagesPanel } from "@/components/admin/control/LiveMessagesPanel";
import { listForAdmin } from "@/lib/db/live-message-queries";
import {
  analyzeConflicts,
} from "@/lib/control/conflicts/propose-solutions";
import { matchRecordToConflictInput } from "@/lib/control/conflicts/detect-conflicts";
import { berlinWallTimeToIso } from "@/lib/schedule/datetime";
import { TournamentControlHq } from "@/components/admin/control/TournamentControlHq";
import { matchRecordToTimeInput } from "@/lib/control/time-predictions";
import {
  getAdminTournamentById,
  getAdminTournamentBySlug,
} from "@/lib/db/admin-queries";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { getAdminLifecyclePanelModel } from "@/lib/db/tournament-lifecycle-admin";
import { getTournamentParticipants } from "@/lib/db/tournament-participants-queries";
import { buildControlKnockoutPreparation } from "@/lib/control/control-knockout-preparation";
import { requireResultsManage } from "@/lib/rbac/action-access";
import { buildControlHqModel } from "@/lib/control/control-hq-model";
import { isHelperServiceConfigured } from "@/lib/control/helper-service-config";
import {
  listHelperTokenRevealsAction,
  listHelperTokens,
} from "@/lib/db/helper-token-actions";
import { CONTROL_HQ_MIGRATION_UNAVAILABLE_MESSAGE } from "@/lib/control/migration-unavailable";
import { teamLabelsFromParticipants } from "@/lib/schedule/admin";
import { resolveTournamentMode } from "@/lib/schedule/tournament-navigation";

type ControlPageProps = {
  params: Promise<{ id: string }>;
};

export const dynamic = "force-dynamic";

async function loadTournament(idOrSlug: string) {
  return (
    (await getAdminTournamentById(idOrSlug)) ??
    (await getAdminTournamentBySlug(idOrSlug))
  );
}

export async function generateMetadata({
  params,
}: ControlPageProps): Promise<Metadata> {
  const { id } = await params;
  const tournament = await loadTournament(id);
  return {
    title: tournament ? `Steuerung · ${tournament.name}` : "Steuerung",
  };
}

export default async function AdminTournamentControlPage({
  params,
}: ControlPageProps) {
  const { id } = await params;
  const tournament = await loadTournament(id);

  if (!tournament) {
    notFound();
  }

  const [stage, lifecycle, leagueConfig, rosterParticipants, resultAccess] = await Promise.all([
    getAdminTournamentStage(tournament.id),
    getAdminLifecyclePanelModel(tournament.id),
    readStoredLeagueScheduleConfig(tournament.id),
    getTournamentParticipants(tournament.id),
    requireResultsManage(),
  ]);

  const helperTokens = stage.ready
    ? await listHelperTokens(tournament.id)
    : { tokens: [], error: null };
  const helperReveals = stage.ready
    ? await listHelperTokenRevealsAction(tournament.id)
    : { reveals: [], error: null };
  const liveMessages = stage.ready
    ? await listForAdmin(tournament.id)
    : { messages: [], error: null, ready: true };
  const teamLabels = teamLabelsFromParticipants(rosterParticipants);
  const mode = resolveTournamentMode({
    competitionFormat:
      leagueConfig.status === "ok" ? leagueConfig.competitionFormat : null,
    groupCount: stage.groups.length,
    ageGroup: tournament.ageGroup,
    playFormat: tournament.playFormat,
  });

  const groupAutoFinish = stage.ready && !resultAccess.error && mode !== "bambini-no-scoring"
    ? await getGroupAutoFinishSetting(tournament.id)
    : null;

  const model = buildControlHqModel({
    tournamentId: tournament.id,
    fields: stage.fields,
    matches: stage.matches,
    teamLabels,
    mode,
  });

  const matchLabels = Object.fromEntries(
    stage.matches.map((match) => {
      const label = (side: "home" | "away") => {
        const participantId =
          side === "home"
            ? (match.homeApplicationId ?? match.homeExternalTeamId)
            : (match.awayApplicationId ?? match.awayExternalTeamId);
        return (participantId ? teamLabels[participantId] : null) ??
          (side === "home" ? "Heim" : "Gast");
      };
      return [match.id, `${label("home")} vs ${label("away")}`];
    }),
  );

  const realtimeEnabled =
    tournament.status !== "completed" &&
    lifecycle.model?.effective !== "completed";

  const koPreparation = buildControlKnockoutPreparation({
    stage,
    config: leagueConfig,
    locked: !realtimeEnabled || tournament.archivedAt != null,
  });

  // Release 7.1D: rule-based conflicts (pure, server-side, no AI).
  const serverNowIso = new Date().toISOString();
  let softDeadlineIso: string | null = null;
  if (tournament.date && tournament.endTime) {
    try {
      softDeadlineIso = berlinWallTimeToIso(tournament.date, tournament.endTime);
    } catch {
      softDeadlineIso = null;
    }
  }
  const assistant = stage.ready
    ? analyzeConflicts({
        matches: stage.matches.map(matchRecordToConflictInput),
        fields: stage.fields.map((field) => ({ id: field.id, name: field.name })),
        nowIso: serverNowIso,
        settings: {
          minimumRestMinutes: tournament.minimumRestMinutes ?? null,
          softDeadlineIso,
        },
      })
    : { issues: [], proposals: [] };

  return (
    <TournamentAdminChrome
      tournament={tournament}
      lifecycle={lifecycle.model}
      mode={mode}
      current="control"
    >
      {!stage.ready ? (
        <p className="border border-line bg-white px-5 py-4 text-[14px] text-muted">
          {CONTROL_HQ_MIGRATION_UNAVAILABLE_MESSAGE}
        </p>
      ) : (
        <div className="grid gap-5">
          <div className="flex flex-wrap justify-end gap-3">
            {/* Full HTML navigation opens a separate screen; no RSC prefetch. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href={`/admin/turniere/${tournament.id}/hallenanzeige`} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 bg-brand-yellow px-4 font-semibold text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow">
              Hallenanzeige öffnen ↗
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href={`/admin/turniere/${tournament.id}/hallenlink`} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 border border-line bg-white px-4 font-semibold text-navy">
              Hallenlink (ohne Anmeldung) ↗
            </a>
          </div>
          <TournamentControlHq
            model={model}
            realtimeEnabled={realtimeEnabled}
            knockoutPreparation={koPreparation ? {
              tournamentId: tournament.id,
              ageGroup: tournament.ageGroup,
              model: koPreparation,
              canManage: !resultAccess.error,
              previewReadOnly: process.env.VERCEL_ENV === "preview",
            } : null}
          />
          {groupAutoFinish ? <GroupAutoFinishPanel
            tournamentId={tournament.id}
            setting={groupAutoFinish.setting}
            error={groupAutoFinish.error}
            previewReadOnly={process.env.VERCEL_ENV === "preview"}
          /> : null}
          <ControlTimePanel
            tournamentId={tournament.id}
            matches={stage.matches.map(matchRecordToTimeInput)}
            fields={stage.fields.map((field) => ({ id: field.id, name: field.name }))}
            matchLabels={matchLabels}
            serverNowIso={new Date().toISOString()}
            locked={!realtimeEnabled}
          />
          <ControlAssistantPanel
            tournamentId={tournament.id}
            issues={assistant.issues}
            proposals={assistant.proposals}
            fields={stage.fields.map((field) => ({ id: field.id, name: field.name }))}
            matchLabels={matchLabels}
            locked={!realtimeEnabled}
          />
          <LiveMessagesPanel
            tournamentId={tournament.id}
            messages={liveMessages.messages}
            fields={stage.fields.map((field) => ({ id: field.id, name: field.name }))}
            ready={liveMessages.ready}
            loadError={liveMessages.error}
            serverNowIso={serverNowIso}
          />
          <HelperTokenPanel
            tournamentId={tournament.id}
            fields={stage.fields.map((field) => ({ id: field.id, name: field.name }))}
            tokens={helperTokens.tokens}
            initialReveals={helperReveals.reveals}
            loadError={helperTokens.error ?? helperReveals.error}
            locked={!realtimeEnabled}
            helperServiceAvailable={isHelperServiceConfigured()}
          />
        </div>
      )}
    </TournamentAdminChrome>
  );
}


