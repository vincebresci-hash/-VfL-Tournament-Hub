import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import {
  applyAssignmentsToMatches,
  fillChampionsLeagueKnockoutQualifiers,
  planChampionsLeagueKnockoutQualifierFill,
  planGroupsKnockoutQualifierAssignments,
} from "@/lib/db/knockout-qualifier-fill";
import { planKnockoutAdvancement } from "@/lib/schedule/knockout-advance";
import { isModuleFWritesEnabled } from "@/lib/admin/ops-write-gates";
import { retryKnockoutWriteConflict } from "@/lib/control/knockout-post-finish-retry";
import {
  applyKnockoutControlWrites,
  type KnockoutControlWrite,
  type OpsRpcClient,
} from "@/lib/db/atomic-ops-writes";

type ControlClient = Awaited<ReturnType<typeof createClient>>;

/**
 * After a helper or admin finishes a match: fill KO placeholders if the
 * deciding group/league matches are done, then advance KO winners.
 * Caller must already have authorized the finish. Writes stay on tournamentId.
 *
 * Existing 7.1 Champions League fill stays active when Module F is gated off.
 * Groups-KO fill and winner advance require the Module F flag and persist
 * through one atomic RPC together with any pending CL fill.
 */
type PostFinishInput = {
  tournamentId: string;
  matchId: string;
  client: ControlClient;
};

export async function runPostFinishKnockoutControl(input: PostFinishInput): Promise<{ error: string | null }> {
  return retryKnockoutWriteConflict(() => planAndPersistPostFinish(input));
}

async function planAndPersistPostFinish(input: PostFinishInput): Promise<{ error: string | null }> {
  const { data: match, error: matchError } = await input.client
    .from("tournament_matches")
    .select("id, tournament_id, phase")
    .eq("id", input.matchId)
    .eq("tournament_id", input.tournamentId)
    .maybeSingle();

  if (matchError || !match) {
    return { error: "Das Ergebnis ist gespeichert. Die K.-o.-Prüfung konnte nicht abgeschlossen werden. Bitte erneut versuchen." };
  }

  if (!isModuleFWritesEnabled()) {
    if (match.phase !== "knockout") {
      const cl = await fillChampionsLeagueKnockoutQualifiers(input.tournamentId, input.client);
      return { error: cl.error };
    }
    return { error: null };
  }

  const writesById = new Map<string, KnockoutControlWrite>();

  if (match.phase !== "knockout") {
    const cl = await planChampionsLeagueKnockoutQualifierFill(input.tournamentId, input.client);
    if (cl.error) {
      return { error: cl.error };
    }
    const groups = await planGroupsKnockoutQualifierAssignments(input.tournamentId, input.client);
    if (groups.error) {
      return { error: groups.error };
    }
    const stage = cl.stage ?? groups.stage ?? (await getAdminTournamentStage(input.tournamentId, input.client));
    const assignments = [...cl.assignments, ...groups.assignments];
    const simulated = applyAssignmentsToMatches(stage.matches, stage, assignments);
    if (simulated.error) {
      return { error: simulated.error };
    }
    for (const assignmentMatch of simulated.matches) {
      const current = stage.matches.find((row) => row.id === assignmentMatch.id);
      if (!current) continue;
      if (
        current.homeApplicationId === assignmentMatch.homeApplicationId &&
        (current.homeExternalTeamId ?? null) === (assignmentMatch.homeExternalTeamId ?? null) &&
        current.awayApplicationId === assignmentMatch.awayApplicationId &&
        (current.awayExternalTeamId ?? null) === (assignmentMatch.awayExternalTeamId ?? null)
      ) {
        continue;
      }
      writesById.set(assignmentMatch.id, {
        id: assignmentMatch.id,
        expected_row_version: current.rowVersion ?? 1,
        home_application_id: assignmentMatch.homeApplicationId,
        home_external_team_id: assignmentMatch.homeExternalTeamId ?? null,
        away_application_id: assignmentMatch.awayApplicationId,
        away_external_team_id: assignmentMatch.awayExternalTeamId ?? null,
      });
    }

    const advanceWrites = planKnockoutAdvancement(simulated.matches);
    for (const write of advanceWrites) {
      const current = stage.matches.find((row) => row.id === write.id);
      if (!current) continue;
      writesById.set(write.id, {
        id: write.id,
        expected_row_version: current.rowVersion ?? 1,
        home_application_id: write.home_application_id,
        home_external_team_id: write.home_external_team_id,
        away_application_id: write.away_application_id,
        away_external_team_id: write.away_external_team_id,
      });
    }
  } else {
    const stage = await getAdminTournamentStage(input.tournamentId, input.client);
    const advanceWrites = planKnockoutAdvancement(stage.matches);
    for (const write of advanceWrites) {
      const current = stage.matches.find((row) => row.id === write.id);
      if (!current) continue;
      writesById.set(write.id, {
        id: write.id,
        expected_row_version: current.rowVersion ?? 1,
        home_application_id: write.home_application_id,
        home_external_team_id: write.home_external_team_id,
        away_application_id: write.away_application_id,
        away_external_team_id: write.away_external_team_id,
      });
    }
  }

  const persistError = await applyKnockoutControlWrites(
    input.client as unknown as OpsRpcClient,
    input.tournamentId,
    [...writesById.values()],
  );
  return { error: persistError };
}
