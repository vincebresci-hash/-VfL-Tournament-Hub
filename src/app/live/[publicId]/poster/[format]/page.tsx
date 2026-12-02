import Image from "next/image";
import { notFound } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { getLivePageDataForTournamentId, resolveLiveTeam } from "@/lib/db/live-queries";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { buildTournamentQr } from "@/lib/qr/tournament-qr";
import { formatDateDe } from "@/lib/format";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import { isBambiniWithoutScoring } from "@/lib/schedule/tournament-navigation";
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
  const hideScores = isBambiniWithoutScoring({
    ageGroup: tournament.ageGroup,
    playFormat: tournament.playFormat,
  });
  const matches = data.stage.matches
    .filter((match) => match.status !== "cancelled")
    .slice(0, isA3 ? 12 : 8);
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
              {formatDateDe(tournament.date)} · {tournament.location} · {tournament.ageGroup}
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

      <section className={`${isA3 ? "mt-[13mm] gap-[14mm]" : "mt-[8mm] gap-[8mm]"} grid flex-none grid-cols-[1fr_auto] items-center`}>
        <div>
          <p className={`${isA3 ? "text-[14pt]" : "text-[10pt]"} font-bold tracking-[0.16em] text-brand-blue uppercase`}>
            Live-Ergebnisse · Spielplan · Tabelle
          </p>
          <h2 className={`${isA3 ? "mt-[4mm] text-[43pt]" : "mt-[2.5mm] text-[29pt]"} max-w-[150mm] font-display leading-[1.02] font-bold uppercase`}>
            Jetzt scannen und Live-Spielplan verfolgen
          </h2>
          <p className={`${isA3 ? "mt-[5mm] text-[15pt]" : "mt-[3mm] text-[10.5pt]"} max-w-[140mm] leading-relaxed text-ink`}>
            Alle Begegnungen, Ergebnisse, Tabellen und die Endrunde direkt auf dem Smartphone – aktuell während des gesamten Turniers.
          </p>
          <p className={`${isA3 ? "mt-[5mm] text-[10pt]" : "mt-[3mm] text-[7pt]"} break-all font-mono text-muted`}>
            {qr.url}
          </p>
        </div>
        <div
          data-testid="poster-qr-code"
          className={`poster-qr min-w-0 overflow-hidden rounded-[5mm] border-brand-yellow bg-white ${
            isA3 ? "w-[104mm] border-[2mm] p-[4mm]" : "w-[70mm] border-[1.5mm] p-[3mm]"
          }`}
          dangerouslySetInnerHTML={{ __html: qr.svg }}
        />
      </section>

      <section className={`${isA3 ? "mt-[12mm]" : "mt-[7mm]"} flex-1 rounded-[4mm] bg-[#f4f7fb] ${isA3 ? "p-[7mm]" : "p-[4.5mm]"}`}>
        <div className="flex items-end justify-between gap-[5mm]">
          <div>
            <p className={`${isA3 ? "text-[10pt]" : "text-[7pt]"} font-bold tracking-[0.14em] text-brand-blue uppercase`}>
              Die nächsten Begegnungen
            </p>
            <h2 className={`${isA3 ? "text-[24pt]" : "text-[16pt]"} font-display font-bold tracking-wide uppercase`}>
              Spielplan
            </h2>
          </div>
          <span className={`${isA3 ? "text-[11pt]" : "text-[8pt]"} font-semibold text-muted`}>
            Ergebnisse live per QR-Code
          </span>
        </div>

        {matches.length > 0 ? (
          <div className={`${isA3 ? "mt-[5mm] gap-[3mm]" : "mt-[3mm] gap-[2mm]"} grid grid-cols-2`}>
            {matches.map((match) => {
              const home = resolveLiveTeam(data.teamMap, match.homeApplicationId, match.homeExternalTeamId);
              const away = resolveLiveTeam(data.teamMap, match.awayApplicationId, match.awayExternalTeamId);
              return (
                <div
                  key={match.id}
                  className={`${isA3 ? "px-[4mm] py-[3mm] text-[11pt]" : "px-[3mm] py-[2mm] text-[8pt]"} flex items-center justify-between gap-[2mm] rounded-[2.5mm] border border-line bg-white`}
                >
                  <span className="font-bold text-brand-blue">{formatBerlinClock(match.scheduledAt) || "–"}</span>
                  <span className="min-w-0 flex-1 truncate text-center font-semibold">{home.label} – {away.label}</span>
                  {!hideScores && match.homeScore != null ? <strong>{match.homeScore}:{match.awayScore}</strong> : null}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-[5mm] flex h-[55%] items-center justify-center rounded-[3mm] border border-dashed border-navy/25 bg-white text-center">
            <p className={`${isA3 ? "text-[16pt]" : "text-[11pt]"} max-w-[130mm] leading-relaxed text-ink`}>
              Der Spielplan wird hier veröffentlicht. Den QR-Code jetzt speichern und am Turniertag alle Aktualisierungen live verfolgen.
            </p>
          </div>
        )}

        {!hideScores && data.groups.length > 0 ? (
          <p className={`${isA3 ? "mt-[6mm] text-[11pt]" : "mt-[3mm] text-[8pt]"} border-l-[1.5mm] border-brand-yellow pl-[3mm] text-muted`}>
            <strong className="text-navy">{data.groups[0]?.name ?? "Tabelle"}:</strong>{" "}
            {data.groups[0]?.standings.slice(0, 5).map((row) => `${row.rank}. ${row.team.label} (${row.points})`).join(" · ") || "Noch keine Ergebnisse"}
          </p>
        ) : null}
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
