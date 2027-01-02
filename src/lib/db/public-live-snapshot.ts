import "server-only";
import { getPublicMatchCenter } from "@/lib/db/match-center-queries";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getLivePageDataForTournamentId, getLivePageData, type LivePageData, type LiveTeamRef } from "@/lib/db/live-queries";
import { listPublicForTournament } from "@/lib/db/live-message-queries";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { createClient, withAnonymousPublicRead } from "@/lib/supabase/server";
import { getPublicGoalTickerSnapshot } from "@/lib/db/goal-ticker-queries";
import { getPublicBambiniSponsorSnapshot } from "@/lib/db/bambini-sponsor-queries";
import { tournamentScoringEnabled } from "@/lib/schedule/tournament-navigation";
import { isPilotTournament } from "@/lib/live/smart-match-center";
import { createFreshPublicationBatcher } from "@/lib/live/fresh-publication-batcher";

const isBambini = (data: LivePageData) => !!data.primary && !tournamentScoringEnabled({ competitionFormat: data.league.competitionFormat, ageGroup: data.primary.ageGroup, playFormat: data.primary.playFormat });

// Time-bucketed keys never serve an arbitrarily stale snapshot after a failed refresh.
const TTL_SECONDS = 30;
const bucketNow = () => Math.floor(Date.now() / (TTL_SECONDS * 1000));
// Distinct short-lived bucket namespace only for the exact, expiring one-field pilot.
// This retains the shared Data Cache and the fresh publication check per origin read.
const idBucketNow = (id: string) => {
  const now = Date.now();
  return isPilotTournament(id, now) ? -Math.floor(now / 3000) : Math.floor(now / (TTL_SECONDS * 1000));
};
const PUBLIC_LIVE_CACHE_TAG = "public-live-snapshots";
// Keep publication and mandatory match reads fail-closed. Optional presentation
// has independent anonymous clients and short deadlines, so a failed sponsor or
// message request cannot mark the entire score snapshot as unavailable.
const OPTIONAL_READ_MS = 2_000;
const byId = unstable_cache(async (id: string, _bucket: number, publishedAt: string) => {
  const data = await withAnonymousPublicRead(() => getLivePageDataForTournamentId(id));
  if (!data?.primary || data.primary.livePublishedAt !== publishedAt) return null;
  if (!data.stage?.ready) throw new Error("Public live stage unavailable");
  const bambini = isBambini(data);
  const [sponsors, liveMessages, goalTicker, bambiniSponsor, matchCenter] = await Promise.all([
    withAnonymousPublicRead(() => listTournamentSponsorsForSurface(data.primary!.id, "live"), OPTIONAL_READ_MS).catch(() => ({ mainSponsor: null, partners: [] })),
    withAnonymousPublicRead(() => listPublicForTournament(data.primary!.id), OPTIONAL_READ_MS).catch(() => []),
    bambini ? null : getPublicGoalTickerSnapshot(data.primary.id),
    bambini ? getPublicBambiniSponsorSnapshot(data.primary.id, (data.stage?.fields??[]).map(f=>f.id)) : null,
    !bambini ? getPublicMatchCenter(data.primary.id) : null,
  ]);
  const { teamMap, ...rest } = data;
  return { data: { ...rest, goalTicker, bambiniSponsor, ...(matchCenter ? {matchCenter} : {}), teamMapEntries: Array.from(teamMap.entries()) }, sponsors, liveMessages, generatedAt: new Date().toISOString() };
}, ["public-live-snapshot-publication-v3"], { revalidate: TTL_SECONDS, tags: [PUBLIC_LIVE_CACHE_TAG] });

const overview = unstable_cache(async (_bucket: number) => {
  const data = await withAnonymousPublicRead(() => getLivePageData());
  if (data.primary && !data.stage?.ready) throw new Error("Public live stage unavailable");
  const { teamMap, ...rest } = data;
  const bambini = isBambini(data);
  const [goalTicker,bambiniSponsor,sponsors,matchCenter] = await Promise.all([
    data.primary && !bambini ? getPublicGoalTickerSnapshot(data.primary.id) : null,
    data.primary && bambini ? getPublicBambiniSponsorSnapshot(data.primary.id,(data.stage?.fields??[]).map(f=>f.id)) : null,
    // Sponsor presentation is optional and must not interrupt the score feed.
    data.primary ? withAnonymousPublicRead(() => listTournamentSponsorsForSurface(data.primary!.id,"live"), OPTIONAL_READ_MS).catch(() => undefined) : undefined,
    data.primary && !bambini ? getPublicMatchCenter(data.primary.id) : null,
  ]);
  return { data: { ...rest, goalTicker, bambiniSponsor, ...(matchCenter ? {matchCenter} : {}), teamMapEntries: Array.from(teamMap.entries()) }, sponsors, generatedAt: new Date().toISOString() };
}, ["public-live-overview-incident-v2"], { revalidate: TTL_SECONDS, tags: [PUBLIC_LIVE_CACHE_TAG] });

function hydrate(data: Omit<LivePageData, "teamMap"> & { teamMapEntries: [string, LiveTeamRef][] }): LivePageData {
  const { teamMapEntries, ...rest } = data;
  return { ...rest, teamMap: new Map(teamMapEntries) };
}

// Publication is an authorization boundary, not a 30-second data-cache entry.
// An admin prefetch/in-flight snapshot can finish after updateTag() and refill
// the old bucket. Never return it to a new origin request after withdrawal.
// Every new origin request still gets a fresh authorization decision: only
// waiters queued before a query starts can share that query. Never reuse
// completed decisions or join an already-dispatched authorization read.
const readLivePublication = createFreshPublicationBatcher(async (ids) => {
  return withAnonymousPublicRead(async () => {
    const client = await createClient();
    const { data, error } = await client.from("tournaments")
      .select("id, live_published_at")
      .in("id", ids)
      .is("archived_at", null)
      .not("live_published_at", "is", null);
    if (error || !data) throw new Error("Public live publication unavailable");
    const decisions = new Map<string, string>();
    for (const row of data) {
      if (typeof row.live_published_at === "string") decisions.set(row.id, row.live_published_at);
    }
    return decisions;
  });
});

// Coalesce cold-cache reads within this server instance as well as sharing the Data Cache.
const inflight = new Map<string, Promise<Awaited<ReturnType<typeof byId>>>>();
export const getPublicLiveSnapshotById = cache(async (id: string) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return null;
  id = id.toLowerCase();
  const publishedAt = await readLivePublication(id);
  if (!publishedAt) return null;
  const bucket = idBucketNow(id);
  // Re-publishing creates a new generation too, so no old in-flight read can poison it.
  const key = JSON.stringify([id, publishedAt, bucket]);
  let request = inflight.get(key);
  if (!request) {
    request = byId(id, bucket, publishedAt);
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
