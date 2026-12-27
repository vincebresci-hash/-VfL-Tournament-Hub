import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LivePageView } from "@/components/live/LivePageView";
import { getPublicLiveOverviewSnapshot } from "@/lib/db/public-live-snapshot";
import { PublicLiveAvailability } from "@/components/live/PublicLiveAvailability";
import { withCanonical } from "@/lib/site";

// Public data uses an explicit short Data Cache; SiteHeader remains request-scoped.

export const metadata: Metadata = withCanonical("/live", {
  title: "Live",
  description:
    "Aktuelles Turnier live: Spielplan, Ergebnisse, Gruppen und Tabellen im VfL Tournament Hub.",
});

export default async function LivePage() {
  const result = await getPublicLiveOverviewSnapshot().catch(() => null);
  if (!result) return <PublicLiveAvailability href="/live" />;
  const { data, generatedAt } = result;

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader variant="solid" knownLiveActive={data.selection.hasLiveToday} />
      <main>
        <PublicLiveAvailability generatedAt={generatedAt} href="/live" />
        <LivePageView data={data} spectatorPollOnly />
      </main>
      <Footer />
    </div>
  );
}
