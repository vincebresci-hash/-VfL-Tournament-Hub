import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LivePageView } from "@/components/live/LivePageView";
import { LiveMessagesBanner } from "@/components/live/LiveMessagesBanner";
import { getLivePageDataForTournamentId } from "@/lib/db/live-queries";
import { listPublicForTournament } from "@/lib/db/live-message-queries";
import {
  buildLiveMobileAbnahmeFixture,
  isLiveMobileAbnahmeFixture,
} from "@/lib/live/live-mobile-abnahme-fixture";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { withCanonical } from "@/lib/site";

type Props = { params: Promise<{ publicId: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { publicId } = await params;
  if (isLiveMobileAbnahmeFixture(publicId)) {
    return withCanonical(`/live/${publicId}`, {
      title: "U15 mobile Abnahme live",
      description: "Release 7.1.1 P0 mobile live fixture",
    });
  }
  const data = await getLivePageDataForTournamentId(publicId);
  if (!data?.primary) return { title: "Live-Turnier" };
  return withCanonical(`/live/${publicId}`, {
    title: `${data.primary.name} live`,
    description: `Spielplan, Ergebnisse, Tabellen und Turnierbaum von ${data.primary.name}.`,
  });
}

export default async function TournamentLivePage({ params }: Props) {
  const { publicId } = await params;

  if (isLiveMobileAbnahmeFixture(publicId)) {
    const { data, sponsors } = buildLiveMobileAbnahmeFixture(publicId);
    return (
      <div className="min-h-screen min-w-0 max-w-full bg-surface">
        <SiteHeader variant="solid" />
        <main id="inhalt" className="min-w-0 max-w-full">
          <LivePageView data={data} sponsors={sponsors} />
        </main>
        <Footer />
      </div>
    );
  }

  const data = await getLivePageDataForTournamentId(publicId);
  if (!data?.primary) notFound();
  const sponsors = await listTournamentSponsorsForSurface(data.primary.id, "live");
  // Release 7.1E: published PUBLIC messages only (pinned first); never helper/field audiences.
  const liveMessages = await listPublicForTournament(data.primary.id);

  return (
    <div className="min-h-screen min-w-0 max-w-full bg-surface">
      <SiteHeader variant="solid" />
      <main id="inhalt" className="min-w-0 max-w-full">
        <LiveMessagesBanner messages={liveMessages} />
        <LivePageView data={data} sponsors={sponsors} />
      </main>
      <Footer />
    </div>
  );
}
