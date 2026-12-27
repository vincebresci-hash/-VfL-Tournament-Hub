import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { coalesce } from "@/lib/live/spectator-refresh-policy";
import { withAnonymousPublicRead } from "@/lib/supabase/server";
import { listPublicTournaments, getPublicTournamentBySlug } from "@/lib/db/tournament-queries";
import { getPublicTournamentStage } from "@/lib/db/schedule-queries";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";

const TTL = 30;
const bucket = () => Math.floor(Date.now() / (TTL * 1000));

// Public data only, never cookies, tokens, admin or application submissions.
const catalog = unstable_cache(
  async (_bucket: number) => withAnonymousPublicRead(listPublicTournaments),
  ["public-spectator-catalog-v1"], { revalidate: TTL },
);
const detail = unstable_cache(
  async (slug: string, _bucket: number) => withAnonymousPublicRead(async () => {
    const tournament = await getPublicTournamentBySlug(slug);
    if (!tournament) return null;
    const [stage, tournamentPartners, leagueConfig] = await Promise.all([
      getPublicTournamentStage(tournament.slug, tournament.id),
      listTournamentSponsorsForSurface(tournament.id, "public"),
      readStoredLeagueScheduleConfig(tournament.id),
    ]);
    if (!stage.ready) throw new Error("Public tournament stage unavailable");
    return { tournament, stage, tournamentPartners, leagueConfig };
  }),
  ["public-spectator-tournament-v1"], { revalidate: TTL },
);

const catalogInflight = new Map<number, ReturnType<typeof catalog>>();
const detailInflight = new Map<string, ReturnType<typeof detail>>();

export const getPublicTournamentCatalogSnapshot = cache(async () => {
  const current = bucket();
  return coalesce(catalogInflight, current, () => catalog(current));
});
export const getPublicTournamentDetailSnapshot = cache(async (slug: string) => {
  if (!slug || slug.length > 200) return null;
  const current = bucket();
  return coalesce(detailInflight, `${current}:${slug}`, () => detail(slug, current));
});
