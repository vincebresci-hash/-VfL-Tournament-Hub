import { HelperTokenPanel } from "@/components/admin/control/HelperTokenPanel";
import { TournamentControlHq } from "@/components/admin/control/TournamentControlHq";
import { TournamentQuickControl } from "@/components/admin/control/TournamentQuickControl";
import { CONTROL_HQ_MIGRATION_UNAVAILABLE_MESSAGE } from "@/lib/control/migration-unavailable";
import type { ControlHqModel } from "@/lib/control/control-hq-model";
import type { HelperTokenSummary } from "@/lib/db/helper-token-actions";
import type { HelperTokenRevealSummary } from "@/lib/control/helper-token-reveal";
import type { TournamentMatchRecord } from "@/types/schedule";

type TeamMark = { label: string; logoUrl: string | null; clubName: string };

type TournamentControlCenterPanelsProps = {
  model: ControlHqModel | null;
  stageReady: boolean;
  matches: TournamentMatchRecord[];
  teamMarks: Record<string, TeamMark>;
  fields: Array<{ id: string; name: string }>;
  tokens: HelperTokenSummary[];
  reveals: HelperTokenRevealSummary[];
  helperLoadError: string | null;
  helperServiceAvailable: boolean;
  realtimeEnabled: boolean;
  liveControlReady: boolean;
  tournamentCompleted: boolean;
  serverNowIso: string;
};

/**
 * Reuses the same 7.1.1 Control HQ / Quick Control / Helper panels —
 * no second helper admin or live state machine.
 */
export function TournamentControlCenterPanels({
  model,
  stageReady,
  matches,
  teamMarks,
  fields,
  tokens,
  reveals,
  helperLoadError,
  helperServiceAvailable,
  realtimeEnabled,
  liveControlReady,
  tournamentCompleted,
  serverNowIso,
}: TournamentControlCenterPanelsProps) {
  if (!stageReady || !model) {
    return (
      <p className="border border-line bg-white px-5 py-4 text-[14px] text-muted">
        {CONTROL_HQ_MIGRATION_UNAVAILABLE_MESSAGE}
      </p>
    );
  }

  return (
    <div className="grid gap-5" data-testid="control-center-panels">
      <TournamentControlHq model={model} realtimeEnabled={realtimeEnabled} />
      <TournamentQuickControl
        model={model}
        matches={matches}
        teamMarks={teamMarks}
        realtimeEnabled={realtimeEnabled}
        liveControlReady={liveControlReady}
        serverNowIso={serverNowIso}
        tournamentCompleted={tournamentCompleted}
      />
      <HelperTokenPanel
        tournamentId={model.tournamentId}
        fields={fields}
        tokens={tokens}
        initialReveals={reveals}
        loadError={helperLoadError}
        locked={!realtimeEnabled}
        helperServiceAvailable={helperServiceAvailable}
      />
    </div>
  );
}
