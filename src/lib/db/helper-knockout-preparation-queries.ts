import "server-only";

import type { HelperContext } from "@/lib/db/helper-field-queries";
import { createClient } from "@/lib/supabase/server";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { buildHelperKnockoutPreparation } from "@/lib/control/helper-knockout-preparation";
import { tournamentCompetitionEditLock } from "@/lib/schedule/tournament-edit-lock";

/** Existing public schedule reads, scoped to a previously resolved helper session.
 * The service role is not used for SELECT; only aggregate counts reach the UI.
 */
export async function loadHelperKnockoutPreparation(context: HelperContext) {
  const supabase = await createClient();
  const config = await readStoredLeagueScheduleConfig(context.tournamentId, supabase);
  if (config.status !== "ok" || config.competitionFormat !== "champions-league" ||
      config.knockoutCutoff == null || config.leagueMatchesPerTeam == null) return null;
  const [stage, tournament] = await Promise.all([
    getAdminTournamentStage(context.tournamentId, supabase),
    supabase.from("tournaments").select("status, lifecycle_state, archived_at")
      .eq("id", context.tournamentId).maybeSingle(),
  ]);
  if (tournament.error || !tournament.data) return null;
  const lock = tournamentCompetitionEditLock({
    status: tournament.data.status,
    lifecycleState: tournament.data.lifecycle_state,
    archivedAt: tournament.data.archived_at,
  });
  return buildHelperKnockoutPreparation({
    stage, config, locked: lock.locked,
    tournamentId: context.tournamentId, grantedFieldIds: context.fieldIds,
  });
}
