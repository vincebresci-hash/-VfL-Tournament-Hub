import "server-only";
import { createClient, withAnonymousPublicRead } from "@/lib/supabase/server";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { parseBambiniSponsorSettings, parseBambiniSponsorSnapshot } from "@/lib/live/bambini-sponsor";

export async function getPublicBambiniSponsorSnapshot(tournamentId: string, fieldIds: string[]) {
  // Shared production backing on Vercel previews: keep the real feature isolated.
  if (process.env.VERCEL_ENV === "preview") return null;
  try {
    return await withAnonymousPublicRead(async () => {
      const client = await createClient();
      const { data, error } = await client.rpc("get_public_bambini_sponsor_snapshot", { p_tournament_id: tournamentId });
      return error ? null : parseBambiniSponsorSnapshot(data, fieldIds);
    }, 2_000);
  } catch {
    return null; // Optional presentation never blocks public live scores/schedule.
  }
}

export async function getHelperBambiniSponsor(tournamentId: string, fieldId: string, sessionHash: string) {
  if (process.env.VERCEL_ENV === "preview") return null;
  try {
    const client = createServiceRoleClientIfConfigured();
    if (!client) return null;
    const { data, error } = await client.rpc("helper_get_bambini_sponsor", { p_session_hash: sessionHash, p_field_id: fieldId });
    const settings = error ? null : parseBambiniSponsorSettings(data);
    if (!settings) return null;
    const sponsors = await listTournamentSponsorsForSurface(tournamentId, "live");
    return { settings, sponsors };
  } catch { return null; }
}
