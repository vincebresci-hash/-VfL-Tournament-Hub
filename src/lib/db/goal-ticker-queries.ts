import "server-only";
import { createClient, withAnonymousPublicRead } from "@/lib/supabase/server";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { DEFAULT_GOAL_TICKER, parseGoalTickerSettings, parseGoalTickerSnapshot } from "@/lib/live/goal-ticker";

export async function getPublicGoalTickerSnapshot(tournamentId: string) {
  try {
    return await withAnonymousPublicRead(async () => {
      const client = await createClient();
      const { data, error } = await client.rpc("get_public_goal_ticker_snapshot", { p_tournament_id: tournamentId });
      return error ? null : parseGoalTickerSnapshot(data);
    }, 2_000);
  } catch {
    // Optional presentation must never cause a live snapshot outage.
    return null;
  }
}
export async function getGoalTickerSettings(tournamentId: string) {
  const client = await createClient();
  const { data, error } = await client.from("tournament_goal_ticker_settings").select("animation,history,sponsor_mode,sponsor_ids").eq("tournament_id",tournamentId).maybeSingle();
  if (error) return null;
  return data ? parseGoalTickerSettings(data) : DEFAULT_GOAL_TICKER;
}
export async function getHelperGoalTickerSettings(tournamentId: string, fieldId: string) {
  const client = await createClient();
  const settings = await getGoalTickerSettings(tournamentId);
  if (!settings || !(settings.animation || settings.history)) return null;
  const [{ data, error },sponsors] = await Promise.all([
    client.from("tournament_goal_ticker_fields").select("enabled,sponsor_mode,sponsor_ids").eq("field_id",fieldId).maybeSingle(),
    listTournamentSponsorsForSurface(tournamentId,"live"),
  ]);
  return error ? null : { enabled: data?.enabled ?? true, settings, mode: data?.sponsor_mode ?? null, sponsorIds: data?.sponsor_ids ?? [], sponsors };
}

// The caller passes only fields from the authenticated helper grant.
// Share the tournament settings and sponsor query across every granted field.
export async function getHelperOverviewGoalTickerSettings(tournamentId: string, fieldIds: string[]) {
  try {
    if (!fieldIds.length) return null;
    const client = await createClient();
    const settings = await getGoalTickerSettings(tournamentId);
    if (!settings || !(settings.animation || settings.history)) return null;
    const [{data,error},sponsors] = await Promise.all([
      client.from("tournament_goal_ticker_fields").select("field_id,enabled,sponsor_mode,sponsor_ids").in("field_id",fieldIds),
      listTournamentSponsorsForSurface(tournamentId,"live"),
    ]);
    if (error) return null;
    const overrides = new Map((data ?? []).map(row=>[row.field_id,row] as const));
    return new Map(fieldIds.map(fieldId => {
      const row = overrides.get(fieldId);
      return [fieldId,{enabled:row?.enabled ?? true,mode:row?.sponsor_mode ?? null,sponsorIds:row?.sponsor_ids ?? [],sponsors}] as const;
    }));
  } catch {
    // Optional ticker must never affect the helper scoring or clock controls.
    return null;
  }
}
