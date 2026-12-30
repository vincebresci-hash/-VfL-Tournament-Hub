import "server-only";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import { isPilotTournament, parseMatchCenter } from "@/lib/live/smart-match-center";

export async function getPublicMatchCenter(tournamentId: string) {
  if (!isPilotTournament(tournamentId)) return null;
  try {
    const client=createServiceRoleClientIfConfigured();
    if (!client) return null;
    const {data,error}=await client.rpc("match_center_public_snapshot",{p_tournament_id:tournamentId});
    return error ? null : parseMatchCenter(data);
  } catch { return null; }
}
export async function getHelperMatchCenter(tournamentId:string, fieldId:string, sessionHash:string) {
  if (!isPilotTournament(tournamentId)) return null;
  try {
    const client=createServiceRoleClientIfConfigured();
    if (!client) return null;
    const {data,error}=await client.rpc("match_center_helper_snapshot",{p_session_hash:sessionHash,p_field_id:fieldId});
    return error ? null : parseMatchCenter(data);
  } catch { return null; }
}
