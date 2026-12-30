"use server";
import { resolveHelperContext } from "@/lib/db/helper-field-queries";
import { helperCanAccessField, isHelperFieldUuid } from "@/lib/control/helper-field-access";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import { isPilotTournament, MATCH_CENTER_KINDS, parseMatchCenter, type MatchCenterKind, type MatchCenterSide } from "@/lib/live/smart-match-center";

export async function updateMatchCenter(fieldId:string, matchId:string|null, startedAt:string|null, operation:"enable"|"disable"|"add"|"undo", eventId:string|null, kind:MatchCenterKind|null, side:MatchCenterSide|null) {
  const fail={error:"Aktion nicht gespeichert. Bitte Ansicht aktualisieren.",snapshot:null};
  try {
    if (process.env.VERCEL_ENV === "preview") return fail;
    if (!isHelperFieldUuid(fieldId)||!["enable","disable","add","undo"].includes(operation)) return fail;
    if ((operation==="add"||operation==="undo")&&(!isHelperFieldUuid(matchId)||typeof startedAt!=="string"||!Number.isFinite(Date.parse(startedAt)))) return fail;
    if ((operation==="add"||operation==="undo")&&!isHelperFieldUuid(eventId)) return fail;
    if (operation==="add"&&(!MATCH_CENTER_KINDS.includes(kind as MatchCenterKind)||(side!=="home"&&side!=="away"))) return fail;
    const resolved=await resolveHelperContext();
    if (!resolved.ok || !isPilotTournament(resolved.context.tournamentId) || !helperCanAccessField(resolved.context.fieldIds,fieldId)) return fail;
    const client=createServiceRoleClientIfConfigured();
    if (!client) return fail;
    const {data,error}=await client.rpc("match_center_helper_action",{p_session_hash:resolved.context.sessionHash,p_field_id:fieldId,p_match_id:matchId,p_expected_started_at:startedAt,p_operation:operation,p_event_id:eventId,p_kind:kind,p_side:side});
    const snapshot=error?null:parseMatchCenter(data);
    return snapshot?{error:null,snapshot}:fail;
  } catch { return fail; }
}
