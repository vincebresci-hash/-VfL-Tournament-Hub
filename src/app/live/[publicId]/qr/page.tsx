import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/Footer";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Container } from "@/components/layout/Container";
import { QrDownloadActions } from "@/components/live/QrDownloadActions";
import { getPublishedLiveTournamentById } from "@/lib/db/tournament-queries";
import { buildTournamentQr, qrDownloadName } from "@/lib/qr/tournament-qr";

export const dynamic = "force-dynamic";

export default async function TournamentQrPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  const tournament = await getPublishedLiveTournamentById(publicId);
  if (!tournament) notFound();
  const qr = await buildTournamentQr(tournament.id);
  const baseName = qrDownloadName(tournament.name);

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader variant="solid" />
      <main id="inhalt">
        <Container className="py-10 sm:py-14">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-brand-blue uppercase">Smart Live</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-wide text-ink uppercase sm:text-4xl">QR-Code · {tournament.name}</h1>
          <div className="mt-8 grid min-w-0 gap-8 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-center">
            <div
              data-testid="tournament-qr"
              className="min-w-0 max-w-[360px] overflow-hidden rounded-2xl border border-line bg-white p-5 shadow-sm [&_svg]:block [&_svg]:h-auto [&_svg]:w-full [&_svg]:max-w-full"
              dangerouslySetInnerHTML={{ __html: qr.svg }}
            />
            <div data-testid="qr-download-details" className="min-w-0">
              <p className="max-w-2xl text-[15px] leading-7 text-muted">Der QR-Code enthält ausschließlich den dauerhaften öffentlichen Live-Link. Hohe Fehlerkorrektur und eine Quiet Zone von vier Modulen sichern die Scanbarkeit.</p>
              <p className="mt-4 break-all rounded-lg bg-white p-3 font-mono text-[12px] text-ink">{qr.url}</p>
              <div className="mt-5"><QrDownloadActions publicId={publicId} baseName={baseName} svg={qr.svg} pngDataUrl={qr.pngDataUrl} /></div>
            </div>
          </div>
        </Container>
      </main>
      <Footer />
    </div>
  );
}
