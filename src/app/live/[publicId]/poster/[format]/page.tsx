import Image from "next/image";
import { notFound } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { getLivePageDataForTournamentId } from "@/lib/db/live-queries";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { buildTournamentQr } from "@/lib/qr/tournament-qr";
import { formatDateDe } from "@/lib/format";
import type { PublicPartner } from "@/types/partner";

export const dynamic = "force-dynamic";

function PartnerMark({ partner, main = false }: { partner: PublicPartner; main?: boolean }) {
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-[2.5mm] bg-white ${
        main ? "h-[25mm] w-full px-[4mm] py-[2mm]" : "h-[12mm] w-[30mm] px-[2mm] py-[1mm]"
      }`}
    >
      {partner.logoUrl ? (
        <Image
          src={partner.logoUrl}
          alt={`${partner.name} Logo`}
          fill
          className="object-contain p-[2mm]"
          unoptimized
        />
      ) : (
        <span className={`${main ? "text-[12pt]" : "text-[8pt]"} text-center font-bold leading-tight text-navy`}>
          {partner.name}
        </span>
      )}
    </div>
  );
}

export default async function TournamentPosterPage({
  params,
}: {
  params: Promise<{ publicId: string; format: string }>;
}) {
  const { publicId, format } = await params;
  if (format !== "a4" && format !== "a3") notFound();
  const data = await getLivePageDataForTournamentId(publicId);
  if (!data?.primary || !data.stage) notFound();

  const isA3 = format === "a3";
  const [qr, sponsors] = await Promise.all([
    buildTournamentQr(publicId, isA3 ? 1400 : 1000),
    listTournamentSponsorsForSurface(publicId, "poster"),
  ]);
  const tournament = data.primary;
  const tournamentDetails = [
    formatDateDe(tournament.date),
    tournament.location,
    tournament.ageGroup,
  ].filter((value): value is string => Boolean(value));
  const pageSize = format.toUpperCase();

  return (
    <main
      data-testid={`qr-poster-${format}`}
      data-has-main-sponsor={Boolean(sponsors.mainSponsor)}
      className="poster-page mx-auto flex flex-col overflow-hidden bg-white text-navy"
      style={{
        boxSizing: "border-box",
        width: isA3 ? "297mm" : "210mm",
        height: isA3 ? "420mm" : "297mm",
        padding: isA3 ? "15mm" : "11mm",
      }}
    >
      <style>{`
        @page { size: ${pageSize} portrait; margin: 0; }
        html, body { margin: 0; padding: 0; background: white; }
        .poster-qr svg { display: block; width: 100%; height: auto; }
        @media print {
          html, body { width: ${isA3 ? "297mm" : "210mm"}; height: ${isA3 ? "420mm" : "297mm"}; }
          body > *:not(.poster-page) { display: none !important; }
          .poster-page { margin: 0 !important; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
        }
      `}</style>

      <header className={`rounded-[6mm] bg-navy text-white ${isA3 ? "p-[10mm]" : "p-[7mm]"}`}>
        <div className="flex items-center gap-[7mm]">
          <div className="flex shrink-0 items-center justify-center rounded-[4mm] bg-white p-[3mm]">
            <Logo className={isA3 ? "h-[31mm]" : "h-[24mm]"} preload />
          </div>
          <div className="min-w-0 flex-1">
            <p className={`${isA3 ? "text-[12pt]" : "text-[8.5pt]"} font-bold tracking-[0.18em] text-brand-yellow uppercase`}>
              VfL Kirchheim/Teck · Tournament Hub
            </p>
            <h1 className={`${isA3 ? "text-[32pt]" : "text-[23pt]"} mt-[2mm] font-display leading-[1.05] font-bold uppercase`}>
              {tournament.name}
            </h1>
            <p className={`${isA3 ? "text-[14pt]" : "text-[10pt]"} mt-[2.5mm] text-white/85`}>
              {tournamentDetails.join(" · ")}
            </p>
          </div>
          {sponsors.mainSponsor ? (
            <div
              data-testid="poster-main-sponsor"
              className={`${isA3 ? "w-[66mm]" : "w-[50mm]"} shrink-0 rounded-[4mm] bg-[#f7f9fc] p-[3mm] text-navy shadow-sm`}
            >
              <p className={`${isA3 ? "text-[9pt]" : "text-[6.5pt]"} text-center font-bold tracking-[0.14em] uppercase`}>
                Präsentiert von
              </p>
              <div className="mt-[1.5mm]">
                <PartnerMark partner={sponsors.mainSponsor} main />
              </div>
            </div>
          ) : null}
        </div>
      </header>

      <section className={`${isA3 ? "mt-[14mm] gap-[16mm]" : "mt-[9mm] gap-[9mm]"} grid min-h-0 flex-1 grid-cols-[1fr_auto] items-center`}>
        <div>
          <p className={`${isA3 ? "text-[14pt]" : "text-[10pt]"} font-bold tracking-[0.16em] text-brand-blue uppercase`}>
            Live-Ergebnisse · Spielplan · Tabelle
          </p>
          <h2 className={`${isA3 ? "mt-[4mm] text-[48pt]" : "mt-[2.5mm] text-[31pt]"} max-w-[150mm] font-display leading-[1.02] font-bold uppercase`}>
            Jetzt scannen und Live-Spielplan verfolgen
          </h2>
          <p className={`${isA3 ? "mt-[6mm] text-[16pt]" : "mt-[4mm] text-[11pt]"} max-w-[140mm] leading-relaxed text-ink`}>
            Spielplan, Ergebnisse, Tabellen und Endrunde direkt auf dem Smartphone – mit demselben QR-Code während des gesamten Turniers.
          </p>
          <p className={`${isA3 ? "mt-[6mm] text-[10pt]" : "mt-[4mm] text-[7pt]"} break-all font-mono text-muted`}>
            {qr.url}
          </p>
        </div>
        <div
          data-testid="poster-qr-code"
          className={`poster-qr min-w-0 overflow-hidden rounded-[5mm] border-brand-yellow bg-white ${
            isA3 ? "w-[122mm] border-[2mm] p-[5mm]" : "w-[78mm] border-[1.5mm] p-[3.5mm]"
          }`}
          dangerouslySetInnerHTML={{ __html: qr.svg }}
        />
      </section>

      <section
        data-testid="poster-scan-guide"
        className={`${isA3 ? "mt-[12mm] p-[9mm]" : "mt-[7mm] p-[5mm]"} flex-none rounded-[4mm] bg-[#f4f7fb]`}
      >
        <div className="flex items-end justify-between gap-[5mm]">
          <div>
            <p className={`${isA3 ? "text-[10pt]" : "text-[7pt]"} font-bold tracking-[0.14em] text-brand-blue uppercase`}>
              Ein QR-Code für den ganzen Turniertag
            </p>
            <h2 className={`${isA3 ? "mt-[1mm] text-[25pt]" : "mt-[0.5mm] text-[17pt]"} font-display font-bold tracking-wide uppercase`}>
              In drei Schritten live dabei
            </h2>
          </div>
          <span className={`${isA3 ? "text-[12pt]" : "text-[8pt]"} font-semibold text-muted`}>
            Keine App erforderlich
          </span>
        </div>
        <ol className={`${isA3 ? "mt-[7mm] gap-[5mm]" : "mt-[4mm] gap-[3mm]"} grid grid-cols-3`}>
          {[
            ["1", "Kamera öffnen"],
            ["2", "QR-Code scannen"],
            ["3", "Live-Spielplan verfolgen"],
          ].map(([step, label]) => (
            <li
              key={step}
              className={`${isA3 ? "min-h-[28mm] p-[5mm] text-[14pt]" : "min-h-[18mm] p-[3mm] text-[9pt]"} flex items-center gap-[3mm] rounded-[2.5mm] border border-line bg-white font-semibold leading-tight`}
            >
              <span className={`${isA3 ? "h-[12mm] w-[12mm] text-[14pt]" : "h-[8mm] w-[8mm] text-[9pt]"} flex shrink-0 items-center justify-center rounded-full bg-brand-yellow font-bold text-navy`}>
                {step}
              </span>
              {label}
            </li>
          ))}
        </ol>
      </section>

      <footer className={`${isA3 ? "mt-[9mm] pt-[5mm]" : "mt-[5mm] pt-[3mm]"} border-t-[1mm] border-brand-yellow`}>
        {sponsors.partners.length > 0 ? (
          <div className="flex items-center justify-between gap-[6mm]">
            <p className={`${isA3 ? "text-[9pt]" : "text-[6.5pt]"} shrink-0 font-bold tracking-[0.16em] text-muted uppercase`}>
              Unterstützt von
            </p>
            <div className="flex flex-wrap items-center justify-end gap-[4mm]">
              {sponsors.partners.map((partner) => <PartnerMark key={partner.id} partner={partner} />)}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-[5mm]">
            <p className={`${isA3 ? "text-[12pt]" : "text-[8pt]"} font-bold tracking-[0.12em] uppercase`}>
              Nachwuchsfußball · Fair Play · Gemeinsam erleben
            </p>
            <p className={`${isA3 ? "text-[10pt]" : "text-[7pt]"} text-muted`}>VfL Kirchheim/Teck</p>
          </div>
        )}
      </footer>
    </main>
  );
}
