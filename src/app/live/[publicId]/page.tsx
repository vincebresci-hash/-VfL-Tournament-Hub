import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { LivePageView } from "@/components/live/LivePageView";
import { getLivePageDataForTournamentId } from "@/lib/db/live-queries";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { withCanonical } from "@/lib/site";

type Props = { params: Promise<{ publicId: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { publicId } = await params;
  const data = await getLivePageDataForTournamentId(publicId);
  if (!data?.primary) return { title: "Live-Turnier" };
  return withCanonical(`/live/${publicId}`, {
    title: `${data.primary.name} live`,
    description: `Spielplan, Ergebnisse, Tabellen und Turnierbaum von ${data.primary.name}.`,
  });
}

export default async function TournamentLivePage({ params }: Props) {
  const { publicId } = await params;
  const data = await getLivePageDataForTournamentId(publicId);
  if (!data?.primary) notFound();
  const sponsors = await listTournamentSponsorsForSurface(data.primary.id, "live");

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader variant="solid" />
      <main id="inhalt"><LivePageView data={data} sponsors={sponsors} /></main>
      <Footer />
    </div>
  );
}
