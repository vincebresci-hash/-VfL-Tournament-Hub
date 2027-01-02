import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { PublicLiveClient } from "@/components/live/PublicLiveClient";
import { toPublicLiveWire } from "@/lib/live/public-live-wire";
import { getPublicLiveOverviewSnapshot } from "@/lib/db/public-live-snapshot";
import { PublicLiveAvailability } from "@/components/live/PublicLiveAvailability";
import { getSiteUrl, withCanonical } from "@/lib/site";
import { requireSpectatorPageLease } from "@/lib/live/spectator-admission-page";
import { spectatorAdmissionConfig } from "@/lib/live/spectator-admission";

// Public data uses an explicit short Data Cache; SiteHeader remains request-scoped.

export const metadata: Metadata = withCanonical("/live", {
  title: "Live",
  description:
    "Aktuelles Turnier live: Spielplan, Ergebnisse, Gruppen und Tabellen im VfL Tournament Hub.",
});

export default async function LivePage() {
  await requireSpectatorPageLease("/live");
  const result = await getPublicLiveOverviewSnapshot().catch(() => null);
  if (!result) return <PublicLiveAvailability href="/live" />;
  const { data } = result;

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader variant="solid" knownLiveActive={data.selection.hasLiveToday} />
      <main>
        <PublicLiveClient initial={toPublicLiveWire(result)} admissionLimited={spectatorAdmissionConfig().limit !== null} snapshotId="overview" serverNowIso={new Date().toISOString()} canonicalSiteUrl={getSiteUrl()} buildSha={process.env.VERCEL_ENV === "preview" ? (process.env.VERCEL_GIT_COMMIT_SHA ?? "preview").slice(0, 7) : null} />
      </main>
      <Footer />
    </div>
  );
}
