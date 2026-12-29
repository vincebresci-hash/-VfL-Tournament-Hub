import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getLivePageDataForTournamentId, getLivePageData, type LivePageData, type LiveTeamRef } from "@/lib/db/live-queries";
import { listPublicForTournament } from "@/lib/db/live-message-queries";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { withAnonymousPublicRead } from "@/lib/supabase/server";
import { getPublicGoalTickerSnapshot } from "@/lib/db/goal-ticker-queries";
import { getPublicBambiniSponsorSnapshot } from "@/lib/db/bambini-sponsor-queries";
import { tournamentScoringEnabled } from "@/lib/schedule/tournament-navigation";

const isBambini = (data: LivePageData) => !!data.primary && !tournamentScoringEnabled({ competitionFormat: data.league.competitionFormat, ageGroup: data.primary.ageGroup, playFormat: data.primary.playFormat });

// Time-bucketed keys never serve an arbitrarily stale snapshot after a failed refresh.
const TTL_SECONDS = 30;
const bucketNow = () => Math.floor(Date.now() / (TTL_SECONDS * 1000));
const PUBLIC_LIVE_CACHE_TAG = "public-live-snapshots";
const byId = unstable_cache(async (id: string, _bucket: number) => withAnonymousPublicRead(async () => {
  const data = await getLivePageDataForTournamentId(id);
  if (!data?.primary) return null;
  if (!data.stage?.ready) throw new Error("Public live stage unavailable");
  const bambini = isBambini(data);
  const [sponsors, liveMessages, goalTicker, bambiniSponsor] = await Promise.all([
    listTournamentSponsorsForSurface(data.primary.id, "live"),
    listPublicForTournament(data.primary.id),
    bambini ? null : getPublicGoalTickerSnapshot(data.primary.id),
    bambini ? getPublicBambiniSponsorSnapshot(data.primary.id, (data.stage?.fields??[]).map(f=>f.id)) : null,
  ]);
  const { teamMap, ...rest } = data;
  return { data: { ...rest, goalTicker, bambiniSponsor, teamMapEntries: Array.from(teamMap.entries()) }, sponsors, liveMessages, generatedAt: new Date().toISOString() };
}), ["public-live-snapshot-incident-v2"], { revalidate: TTL_SECONDS, tags: [PUBLIC_LIVE_CACHE_TAG] });

const overview = unstable_cache(async (_bucket: number) => withAnonymousPublicRead(async () => {
  const data = await getLivePageData();
  if (data.primary && !data.stage?.ready) throw new Error("Public live stage unavailable");
  const { teamMap, ...rest } = data;
  const bambini = isBambini(data);
  const [goalTicker,bambiniSponsor,sponsors] = await Promise.all([
    data.primary && !bambini ? getPublicGoalTickerSnapshot(data.primary.id) : null,
    data.primary && bambini ? getPublicBambiniSponsorSnapshot(data.primary.id,(data.stage?.fields??[]).map(f=>f.id)) : null,
    data.primary && bambini ? listTournamentSponsorsForSurface(data.primary.id,"live") : undefined,
  ]);
  return { data: { ...rest, goalTicker, bambiniSponsor, teamMapEntries: Array.from(teamMap.entries()) }, sponsors, generatedAt: new Date().toISOString() };
}), ["public-live-overview-incident-v2"], { revalidate: TTL_SECONDS, tags: [PUBLIC_LIVE_CACHE_TAG] });

function hydrate(data: Omit<LivePageData, "teamMap"> & { teamMapEntries: [string, LiveTeamRef][] }): LivePageData {
  const { teamMapEntries, ...rest } = data;
  return { ...rest, teamMap: new Map(teamMapEntries) };
}

// Coalesce cold-cache reads within this server instance as well as sharing the Data Cache.
const inflight = new Map<string, Promise<Awaited<ReturnType<typeof byId>>>>();
export const getPublicLiveSnapshotById = cache(async (id: string) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return null;
  const bucket = bucketNow();
  const key = `${id}:${bucket}`;
  let request = inflight.get(key);
  if (!request) {
    request = byId(id, bucket);
    inflight.set(key, request);
    const clear = () => { if (inflight.get(key) === request) inflight.delete(key); };
    void request.then(clear, clear);
  }
  const result = await request;
  return result ? {
    ...result,
    liveMessages: result.liveMessages.filter((message) => !message.expiresAt || Date.parse(message.expiresAt) > Date.now()),
    data: hydrate(result.data),
  } : null;
});
const overviewInflight = new Map<number, Promise<Awaited<ReturnType<typeof overview>>>>();
export const getPublicLiveOverviewSnapshot = cache(async () => {
  const bucket = bucketNow();
  let request = overviewInflight.get(bucket);
  if (!request) {
    request = overview(bucket);
    overviewInflight.set(bucket, request);
    const clear = () => { if (overviewInflight.get(bucket) === request) overviewInflight.delete(bucket); };
    void request.then(clear, clear);
  }
  const result = await request;
  return { ...result, data: hydrate(result.data) };
});
