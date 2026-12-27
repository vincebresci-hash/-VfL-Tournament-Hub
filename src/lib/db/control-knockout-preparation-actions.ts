"use server";

import { revalidatePath } from "next/cache";
import { requireResultsManage } from "@/lib/rbac/action-access";
import { requireEditableTournament } from "@/lib/db/require-editable-tournament";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { fillChampionsLeagueKnockoutQualifiersAction } from "@/lib/db/knockout-actions";
import { buildControlKnockoutPreparation } from "@/lib/control/control-knockout-preparation";

/** Control HQ adapter: re-read state before delegating to the existing authorized action.
 * Vercel Preview shares the live DB; keep this new entry point read-only there.
 */
export async function fillControlKnockoutQualifiersAction(tournamentId: string): Promise<{ error: string | null; notice: string | null }> {
  const access = await requireResultsManage();
  if (access.error) return { error: access.error, notice: null };
  if (process.env.VERCEL_ENV === "preview") {
    return { error: "Diese Vorschau ist zum Schutz der produktiven Turnierdaten schreibgeschützt.", notice: null };
  }
  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) return { error: editable.error, notice: null };
  const [stage, config] = await Promise.all([
    getAdminTournamentStage(tournamentId), readStoredLeagueScheduleConfig(tournamentId),
  ]);
  const model = buildControlKnockoutPreparation({ stage, config, locked: false });
  if (model?.status === "assigned") return { error: null, notice: "Alle Qualifizierten sind bereits eingesetzt." };
  if (model?.status !== "ready") {
    return { error: model?.message ?? "Die Qualifikation ist noch nicht verfügbar.", notice: null };
  }
  const result = await fillChampionsLeagueKnockoutQualifiersAction(tournamentId);
  if (!result.error) {
    revalidatePath("/admin/steuerung");
    revalidatePath(`/admin/turniere/${tournamentId}/steuerung`);
  }
  return result;
}
