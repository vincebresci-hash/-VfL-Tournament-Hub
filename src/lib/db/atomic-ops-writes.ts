import "server-only";

import { toUserFacingDbError } from "@/lib/db/errors";
import { KNOCKOUT_WRITE_CONFLICT } from "@/lib/control/knockout-post-finish-retry";

type RpcError = { message?: string; code?: string } | null;

export type OpsRpcClient = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ error: RpcError }>;
};

export type KnockoutControlWrite = {
  id: string;
  expected_row_version: number;
  home_application_id: string | null;
  home_external_team_id: string | null;
  away_application_id: string | null;
  away_external_team_id: string | null;
};

export type EmergencyPatchWrite = {
  match_id: string;
  expected_row_version: number;
  field_id?: string | null;
  scheduled_at?: string | null;
  home_application_id?: string | null;
  away_application_id?: string | null;
  home_external_team_id?: string | null;
  away_external_team_id?: string | null;
};

export type EmergencyMembershipWrite = {
  member_id: string;
  application_id: string | null;
  external_team_id: string | null;
};

function rpcMissing(error: RpcError): boolean {
  return /Could not find the function|schema cache|PGRST202|does not exist/i.test(error?.message ?? "");
}

export async function applyKnockoutControlWrites(
  client: OpsRpcClient,
  tournamentId: string,
  writes: KnockoutControlWrite[],
): Promise<string | null> {
  if (writes.length === 0) {
    return null;
  }
  const { error } = await client.rpc("apply_knockout_control_writes", {
    p_tournament_id: tournamentId,
    p_writes: writes,
  });
  if (!error) {
    return null;
  }
  if (rpcMissing(error)) {
    return "Die atomare K.-o.-Speicherung ist noch nicht freigegeben. Es wurde nichts geändert.";
  }
  if (error.code === "40001" || (error.message ?? "").includes("Row version conflict")) {
    return KNOCKOUT_WRITE_CONFLICT;
  }
  return toUserFacingDbError("Die K.-o.-Änderung konnte nicht gespeichert werden.", error);
}

export async function applyEmergencySchedulePatches(
  client: OpsRpcClient,
  tournamentId: string,
  patches: EmergencyPatchWrite[],
  membership: EmergencyMembershipWrite | null,
): Promise<string | null> {
  const { error } = await client.rpc("apply_emergency_schedule_patches", {
    p_tournament_id: tournamentId,
    p_patches: patches,
    p_membership: membership,
  });
  if (!error) {
    return null;
  }
  if (rpcMissing(error)) {
    return "Die atomare Notfall-Spielplan-Speicherung ist noch nicht freigegeben. Es wurde nichts geändert.";
  }
  if (error.code === "40001" || (error.message ?? "").includes("Row version conflict")) {
    return "Der Spielplan wurde zwischenzeitlich geändert. Bitte die Vorschau erneut erzeugen.";
  }
  return toUserFacingDbError("Die Notfall-Änderung konnte nicht gespeichert werden.", error);
}
