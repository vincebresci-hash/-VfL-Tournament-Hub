import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import {
  fillChampionsLeagueKnockoutQualifiers,
  fillGroupsKnockoutQualifiers,
} from "@/lib/db/knockout-qualifier-fill";
import { planKnockoutAdvancement } from "@/lib/schedule/knockout-advance";
import { toUserFacingDbError } from "@/lib/db/errors";

type ControlClient = Awaited<ReturnType<typeof createClient>>;

/**
 * After a helper or admin finishes a match: fill KO placeholders if the
 * deciding group/league matches are done, then advance KO winners.
 * Caller must already have authorized the finish. Writes stay on tournamentId.
 */
export async function runPostFinishKnockoutControl(input: {
  tournamentId: string;
  matchId: string;
  client: ControlClient;
}): Promise<{ error: string | null }> {
  const { data: match, error: matchError } = await input.client
    .from("tournament_matches")
    .select("id, tournament_id, phase")
    .eq("id", input.matchId)
    .eq("tournament_id", input.tournamentId)
    .maybeSingle();

  if (matchError || !match) {
    return { error: null };
  }

  if (match.phase !== "knockout") {
    const cl = await fillChampionsLeagueKnockoutQualifiers(input.tournamentId, input.client);
    if (cl.error) {
      return { error: cl.error };
    }
    const groups = await fillGroupsKnockoutQualifiers(input.tournamentId, input.client);
    if (groups.error) {
      return { error: groups.error };
    }
  }

  const stage = await getAdminTournamentStage(input.tournamentId, input.client);
  const writes = planKnockoutAdvancement(stage.matches);
  for (const write of writes) {
    const { error } = await input.client
      .from("tournament_matches")
      .update({
        home_application_id: write.home_application_id,
        home_external_team_id: write.home_external_team_id,
        away_application_id: write.away_application_id,
        away_external_team_id: write.away_external_team_id,
      })
      .eq("id", write.id)
      .eq("tournament_id", input.tournamentId)
      .neq("status", "completed")
      .neq("status", "live");
    if (error) {
      return {
        error: toUserFacingDbError("Die KO-Sieger konnten nicht weitergesetzt werden.", error),
      };
    }
  }
  return { error: null };
}
