import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LivePageView } from "@/components/live/LivePageView";
import { LiveMessagesBanner } from "@/components/live/LiveMessagesBanner";
import { getPublicLiveSnapshotById } from "@/lib/db/public-live-snapshot";
import { PublicLiveAvailability } from "@/components/live/PublicLiveAvailability";
import {
  buildLiveMobileAbnahmeFixture,
  isLiveMobileAbnahmeFixture,
} from "@/lib/live/live-mobile-abnahme-fixture";
import { withCanonical } from "@/lib/site";

type Props = { params: Promise<{ publicId: string }> };

// Public data uses an explicit short Data Cache; SiteHeader remains request-scoped.

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { publicId } = await params;
  if (isLiveMobileAbnahmeFixture(publicId)) {
    return withCanonical(`/live/${publicId}`, {
      title: "U15 mobile Abnahme live",
      description: "Release 7.1.1 P0 mobile live fixture",
    });
  }
  const data = (await getPublicLiveSnapshotById(publicId).catch(() => null))?.data;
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

  const result = await getPublicLiveSnapshotById(publicId).catch(() => undefined);
  if (result === undefined) return <PublicLiveAvailability href={`/live/${publicId}`} />;
  if (!result?.data.primary) notFound();
  const { data, sponsors, liveMessages, generatedAt } = result;

  return (
    <div className="min-h-screen min-w-0 max-w-full bg-surface">
      <SiteHeader variant="solid" knownLiveActive={data.selection.hasLiveToday} />
      <main id="inhalt" className="min-w-0 max-w-full">
        <PublicLiveAvailability generatedAt={generatedAt} href={`/live/${publicId}`} />
        <LiveMessagesBanner messages={liveMessages} />
        <LivePageView data={data} sponsors={sponsors} spectatorPollOnly />
      </main>
      <Footer />
    </div>
  );
}
