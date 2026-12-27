import { HelperTokenPanel } from "@/components/admin/control/HelperTokenPanel";
import { TournamentControlHq } from "@/components/admin/control/TournamentControlHq";
import { TournamentQuickControl } from "@/components/admin/control/TournamentQuickControl";
import { CONTROL_HQ_MIGRATION_UNAVAILABLE_MESSAGE } from "@/lib/control/migration-unavailable";
import type { ControlKnockoutPreparationProps } from "@/components/admin/control/ControlKnockoutPreparationPanel";
import type { ControlHqModel } from "@/lib/control/control-hq-model";
import type { HelperTokenRevealSummary } from "@/lib/control/helper-token-reveal";
import type { TournamentMatchRecord } from "@/types/schedule";

type TeamMark = { label: string; logoUrl: string | null; clubName: string };

/** Minimal token summary shape — avoid importing `"use server"` modules into this tree. */
export type ControlCenterHelperToken = {
  id: string;
  fieldId: string;
  fieldIds: string[];
  label: string;
  expiresAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  state: "active" | "expiring" | "expired" | "revoked";
};

type TournamentControlCenterPanelsProps = {
  tournamentId: string;
  model: ControlHqModel | null;
  knockoutPreparation?: ControlKnockoutPreparationProps | null;
  stageReady: boolean;
  matches: TournamentMatchRecord[];
  teamMarks: Record<string, TeamMark>;
  fields: Array<{ id: string; name: string }>;
  tokens: ControlCenterHelperToken[];
  reveals: HelperTokenRevealSummary[];
  helperLoadError: string | null;
  helperServiceAvailable: boolean;
  helperServiceMessage?: string | null;
  realtimeEnabled: boolean;
  liveControlReady: boolean;
  tournamentCompleted: boolean;
  serverNowIso: string;
  loadError?: string | null;
};

/**
 * Reuses the same 7.1.1 Control HQ / Quick Control / Helper panels —
 * no second helper admin or live state machine.
 *
 * P0: Only Control HQ owns LiveAutoRefresh here (`enableLiveRefresh={false}`
 * on QuickControl) to avoid duplicate Realtime topics for one tournament.
 */
export function TournamentControlCenterPanels({
  tournamentId,
  model,
  knockoutPreparation = null,
  stageReady,
  matches,
  teamMarks,
  fields,
  tokens,
  reveals,
  helperLoadError,
  helperServiceAvailable,
  helperServiceMessage = null,
  realtimeEnabled,
  liveControlReady,
  tournamentCompleted,
  serverNowIso,
  loadError = null,
}: TournamentControlCenterPanelsProps) {
  if (loadError) {
    return (
      <p
        className="border border-[#d9b0b0] bg-[#fff5f5] px-5 py-4 text-[14px] text-[#9a2b2b]"
        role="alert"
        data-control-center-load-error="true"
      >
        {loadError}
      </p>
    );
  }

  if (!stageReady || !model) {
    return (
      <p className="border border-line bg-white px-5 py-4 text-[14px] text-muted">
        {CONTROL_HQ_MIGRATION_UNAVAILABLE_MESSAGE}
      </p>
    );
  }

  return (
    <div
      className="grid gap-5"
      data-testid="control-center-panels"
      data-control-center-tournament={tournamentId}
      key={tournamentId}
    >
      <TournamentControlHq model={model} realtimeEnabled={realtimeEnabled} knockoutPreparation={knockoutPreparation} />
      <TournamentQuickControl
        model={model}
        matches={matches}
        teamMarks={teamMarks}
        realtimeEnabled={realtimeEnabled}
        liveControlReady={liveControlReady}
        serverNowIso={serverNowIso}
        tournamentCompleted={tournamentCompleted}
        enableLiveRefresh={false}
      />
      <HelperTokenPanel
        tournamentId={model.tournamentId}
        fields={fields}
        tokens={tokens}
        initialReveals={reveals}
        loadError={helperLoadError}
        locked={!realtimeEnabled}
        helperServiceAvailable={helperServiceAvailable}
        unavailableMessage={helperServiceMessage}
      />
    </div>
  );
}
