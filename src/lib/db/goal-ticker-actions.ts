"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import { requireTournamentsManage } from "@/lib/rbac/action-access";
import { getAdminTournamentPartnerAssignmentState } from "@/lib/partners/queries";
import { resolveHelperContext, helperTournamentScoringEnabled } from "@/lib/db/helper-field-queries";
import { isHelperFieldUuid, helperCanAccessField } from "@/lib/control/helper-field-access";
import { parseGoalTickerSettings, type GoalTickerSettings, type GoalSponsorMode } from "@/lib/live/goal-ticker";

export async function saveGoalTickerSettings(tournamentId: string, input: GoalTickerSettings) {
  const access = await requireTournamentsManage();
  if (access.error || !access.session || !isHelperFieldUuid(tournamentId)) return { error: "Nicht autorisiert." };
  const settings = parseGoalTickerSettings(input);
  if (!settings) return { error: "Ungültige Einstellungen." };
  if ((settings.animation || settings.history) && !await helperTournamentScoringEnabled(tournamentId)) return { error: "Für dieses Turnier ist keine Ergebniswertung aktiviert." };
  if (settings.sponsor_mode === "fixed" || settings.sponsor_mode === "rotate") {
    const assignments = await getAdminTournamentPartnerAssignmentState(tournamentId);
    const valid = new Set(assignments.assignments.filter(a=>a.showLive && a.partner.isActive).map(a=>a.partner.id));
    if (!settings.sponsor_ids.length || !settings.sponsor_ids.every(id=>valid.has(id)) || (settings.sponsor_mode==="fixed" && settings.sponsor_ids.length!==1)) return { error: "Bitte gültige Live-Sponsoren dieses Turniers auswählen." };
  } else settings.sponsor_ids = [];
  const client = await createClient();
  const { error } = await client.from("tournament_goal_ticker_settings").upsert({ tournament_id: tournamentId, ...settings });
  if (error) return { error: "Einstellungen konnten nicht gespeichert werden." };
  revalidatePath(`/admin/turniere/${tournamentId}/bearbeiten`);
  return { error: null };
}

export async function saveHelperGoalTickerField(fieldId: string, enabled: boolean, mode: GoalSponsorMode | null, sponsorIds: string[]) {
  const resolved = await resolveHelperContext();
  if (!resolved.ok || !isHelperFieldUuid(fieldId) || typeof enabled !== "boolean" || !helperCanAccessField(resolved.context.fieldIds,fieldId)) return { error: "Zugang ungültig oder Feld nicht freigegeben." };
  if (!await helperTournamentScoringEnabled(resolved.context.tournamentId)) return { error: "Für dieses Turnier ist keine Ergebniswertung aktiviert." };
  if (mode !== null && !parseGoalTickerSettings({animation:true,history:true,sponsor_mode:mode,sponsor_ids:sponsorIds})) return {error:"Ungültige Sponsor-Auswahl."};
  if (!Array.isArray(sponsorIds) || sponsorIds.length>32 || !sponsorIds.every(isHelperFieldUuid)) return {error:"Ungültige Sponsor-Auswahl."};
  const client = createServiceRoleClientIfConfigured();
  if (!client) return { error: "Der Helfer-Dienst ist derzeit nicht verfügbar." };
  const { error } = await client.rpc("helper_set_goal_ticker_field", {p_session_hash:resolved.context.sessionHash,p_field_id:fieldId,p_enabled:enabled,p_sponsor_mode:mode,p_sponsor_ids:[...new Set(sponsorIds)]});
  if (error) return { error: "Die Einstellung konnte nicht gespeichert werden." };
  revalidatePath(`/helper/feld/${fieldId}`);
  return { error: null };
}
