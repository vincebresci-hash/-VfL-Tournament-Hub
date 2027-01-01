import "server-only";
import { resolveHelperContext } from "@/lib/db/helper-field-queries";
import { createClient } from "@/lib/supabase/server";
import { getPublicTournamentStage } from "@/lib/db/schedule-queries";
import { buildGroupSummaries, rosterTeamMap } from "@/lib/live/live-standings";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { tournamentScoringEnabled } from "@/lib/schedule/tournament-navigation";
import { buildHelperTableQualification } from "@/lib/live/helper-table-qualification";
import { helperLandingPath } from "@/lib/control/helper-tokens";


import type { LiveGroupSummary } from "@/lib/live/live-standings";
import type { LiveQualificationModel } from "@/lib/live/live-qualification";

export type HelperTableSnapshot = {
  tournamentId: string;
  tournamentName: string;
  back: string;
  generatedAt: string;
  groups: LiveGroupSummary[];
  qualification: LiveQualificationModel;
  cl: boolean;
  scoring: boolean;
};
type Result = { kind: "ready"; snapshot: HelperTableSnapshot } |
  { kind: "invalid" } | { kind: "unavailable"; back?: string };

// Same calculation and session boundary as the existing helper table; no scoring writes.
export async function loadHelperTableSnapshot(): Promise<Result> {
  const resolved = await resolveHelperContext();
  if (!resolved.ok) return { kind: resolved.reason === "unavailable" ? "unavailable" : "invalid" };
  const { context } = resolved;
  const supabase = await createClient();
  const { data: tournament, error } = await supabase.from("tournaments")
    .select("id, slug, name, age_group, play_format, competition_format")
    .eq("id", context.tournamentId).maybeSingle();
  const back = helperLandingPath(context.fieldIds,context.fieldId);
  if (error || !tournament) return { kind: "unavailable", back };
  const [stage, config] = await Promise.all([
    getPublicTournamentStage(tournament.slug, context.tournamentId),
    readStoredLeagueScheduleConfig(context.tournamentId, supabase),
  ]);
  if (!stage.ready || config.status === "error") return { kind: "unavailable", back };
  const format = config.status === "ok" ? config.competitionFormat : null;
  const scoring = tournamentScoringEnabled({ competitionFormat: format, ageGroup: tournament.age_group, playFormat: tournament.play_format });
  const groups = stage.ready && scoring ? buildGroupSummaries(stage, rosterTeamMap(stage.roster)) : [];
  const cl = config.status === "ok" && config.competitionFormat === "champions-league";
  const qualification = buildHelperTableQualification({
    scoring, cl, groups, matches: stage.matches, hasStoredGroups: stage.groups.length > 0,
    knockoutCutoff: config.status === "ok" ? config.knockoutCutoff : null,
    matchesPerTeam: config.status === "ok" ? config.leagueMatchesPerTeam : null,
  });

  return { kind: "ready", snapshot: {
    tournamentId: context.tournamentId, tournamentName: tournament.name, back,
    generatedAt: new Date().toISOString(), groups, qualification, cl, scoring,
  } };
}
