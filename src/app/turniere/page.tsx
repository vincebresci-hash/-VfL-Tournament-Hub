import type { Metadata } from "next";
import { TournamentCatalog } from "@/components/tournaments/TournamentCatalog";
import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Container } from "@/components/layout/Container";
import { getPublicTournamentCatalogSnapshot } from "@/lib/db/public-tournament-snapshot";
import { hasActiveLiveTournamentToday } from "@/lib/live/select-live-tournament";
import { PublicLiveAvailability } from "@/components/live/PublicLiveAvailability";
import { getAppSettings } from "@/lib/settings";
import { withCanonical } from "@/lib/site";

export const metadata: Metadata = withCanonical("/turniere", {
  title: "Turniere",
});

export const dynamic = "force-dynamic";

export default async function TurnierePage() {
  const [tournaments, settings] = await Promise.all([
    getPublicTournamentCatalogSnapshot().catch(() => undefined),
    getAppSettings(),
  ]);

  if (!tournaments) return <PublicLiveAvailability href="/turniere" />;

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader variant="solid" knownLiveActive={hasActiveLiveTournamentToday(tournaments)} />
      <main id="inhalt" className="flex-1 bg-background">
        <Container className="py-12 sm:py-16 lg:py-20">
          <h1 className="font-display text-4xl font-bold tracking-wide text-ink uppercase sm:text-5xl">
            Turniere
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Unsere Jugendturniere im Überblick.
          </p>
          <TournamentCatalog
            tournaments={tournaments}
            applicationsEnabled={settings.applicationsEnabled}
            waitlistEnabled={settings.waitlistEnabled}
          />
        </Container>
      </main>
      <Footer />
    </div>
  );
}
