import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getLivePageDataForTournamentId, getLivePageData, type LivePageData, type LiveTeamRef } from "@/lib/db/live-queries";
import { listPublicForTournament } from "@/lib/db/live-message-queries";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { withAnonymousPublicRead } from "@/lib/supabase/server";

const TTL_SECONDS = 30;
const byId = unstable_cache(async (id: string) => withAnonymousPublicRead(async () => {
  const data = await getLivePageDataForTournamentId(id);
  if (!data?.primary) return null;
  if (!data.stage?.ready) throw new Error("Public live stage unavailable");
  const [sponsors, liveMessages] = await Promise.all([
    listTournamentSponsorsForSurface(data.primary.id, "live"),
    listPublicForTournament(data.primary.id),
  ]);
  const { teamMap, ...rest } = data;
  return { data: { ...rest, teamMapEntries: Array.from(teamMap.entries()) }, sponsors, liveMessages, generatedAt: new Date().toISOString() };
}), ["public-live-snapshot-incident-v1"], { revalidate: TTL_SECONDS });

const overview = unstable_cache(async () => withAnonymousPublicRead(async () => {
  const data = await getLivePageData();
  if (data.primary && !data.stage?.ready) throw new Error("Public live stage unavailable");
  const { teamMap, ...rest } = data;
  return { data: { ...rest, teamMapEntries: Array.from(teamMap.entries()) }, generatedAt: new Date().toISOString() };
}), ["public-live-overview-incident-v1"], { revalidate: TTL_SECONDS });

function hydrate(data: Omit<LivePageData, "teamMap"> & { teamMapEntries: [string, LiveTeamRef][] }): LivePageData {
  const { teamMapEntries, ...rest } = data;
  return { ...rest, teamMap: new Map(teamMapEntries) };
}

// Coalesce cold-cache reads within this server instance as well as sharing the Data Cache.
const inflight = new Map<string, Promise<Awaited<ReturnType<typeof byId>>>>();
export const getPublicLiveSnapshotById = cache(async (id: string) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return null;
  let request = inflight.get(id);
  if (!request) {
    request = byId(id);
    inflight.set(id, request);
    const clear = () => { if (inflight.get(id) === request) inflight.delete(id); };
    void request.then(clear, clear);
  }
  const result = await request;
  return result ? { ...result, data: hydrate(result.data) } : null;
});
export const getPublicLiveOverviewSnapshot = cache(async () => {
  const result = await overview();
  return { ...result, data: hydrate(result.data) };
});