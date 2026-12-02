import Image from "next/image";
import { notFound } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { getLivePageDataForTournamentId, resolveLiveTeam } from "@/lib/db/live-queries";
import { listTournamentSponsorsForSurface } from "@/lib/partners/queries";
import { buildTournamentQr } from "@/lib/qr/tournament-qr";
import { formatDateDe } from "@/lib/format";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import { isBambiniWithoutScoring } from "@/lib/schedule/tournament-navigation";

export const dynamic = "force-dynamic";

export default async function TournamentPosterPage({ params }: { params: Promise<{ publicId: string; format: string }> }) {
  const { publicId, format } = await params;
  if (format !== "a4" && format !== "a3") notFound();
  const data = await getLivePageDataForTournamentId(publicId);
  if (!data?.primary || !data.stage) notFound();
  const [qr, sponsors] = await Promise.all([
    buildTournamentQr(publicId, format === "a3" ? 1400 : 1000),
    listTournamentSponsorsForSurface(publicId, "poster"),
  ]);
  const tournament = data.primary;
  const hideScores = isBambiniWithoutScoring({ ageGroup: tournament.ageGroup, playFormat: tournament.playFormat });
  const matches = data.stage.matches.filter((match) => match.status !== "cancelled").slice(0, 8);
  const pageSize = format.toUpperCase();

  return (
    <main className="mx-auto min-h-screen bg-white p-[12mm] text-navy print:p-0" style={{ width: format === "a3" ? "297mm" : "210mm", minHeight: format === "a3" ? "420mm" : "297mm" }}>
      <style>{`
        @page { size: ${pageSize} portrait; margin: 0; }
        .poster-qr svg { display: block; width: 100%; height: auto; }
        @media print { body { background: white; } }
      `}</style>
      <header className="rounded-[6mm] bg-navy p-[8mm] text-white">
        <div className="flex items-start gap-[7mm]">
          <Logo className="h-[26mm]" preload />
          <div className="min-w-0 flex-1">
            <p className="text-[10pt] font-bold tracking-[0.18em] text-brand-yellow uppercase">VfL Kirchheim/Teck · Tournament Hub</p>
            <h1 className="mt-[2mm] font-display text-[25pt] leading-tight font-bold uppercase">{tournament.name}</h1>
            <p className="mt-[2mm] text-[11pt] text-white/80">{formatDateDe(tournament.date)} · {tournament.location} · {tournament.ageGroup}</p>
          </div>
          {sponsors.mainSponsor ? (
            <div className="w-[48mm] rounded-[3mm] bg-white p-[3mm] text-navy">
              <p className="text-[7pt] font-bold tracking-wider uppercase">Präsentiert von</p>
              <div className="relative mt-[1mm] h-[20mm]">
                {sponsors.mainSponsor.logoUrl ? <Image src={sponsors.mainSponsor.logoUrl} alt={`${sponsors.mainSponsor.name} Logo`} fill className="object-contain" unoptimized /> : <p className="text-[10pt] font-bold">{sponsors.mainSponsor.name}</p>}
              </div>
            </div>
          ) : null}
        </div>
      </header>

      <section className="mt-[8mm] grid grid-cols-[1fr_78mm] gap-[10mm]">
        <div>
          <p className="text-[11pt] font-bold tracking-[0.16em] text-brand-blue uppercase">Live-Ergebnisse · Spielplan · Tabelle</p>
          <h2 className="mt-[3mm] font-display text-[32pt] leading-none font-bold uppercase">Jetzt scannen</h2>
          <p className="mt-[4mm] max-w-[105mm] text-[12pt] leading-relaxed text-ink">Alle Begegnungen, Ergebnisse, Tabellen und die Endrunde direkt auf dem Smartphone verfolgen.</p>
          <p className="mt-[5mm] break-all font-mono text-[8pt] text-muted">{qr.url}</p>
        </div>
        <div className="poster-qr min-w-0 overflow-hidden rounded-[5mm] border-[1.5mm] border-brand-yellow bg-white p-[3mm]" dangerouslySetInnerHTML={{ __html: qr.svg }} />
      </section>

      {matches.length > 0 ? (
        <section className="mt-[9mm]">
          <h2 className="font-display text-[16pt] font-bold tracking-wide uppercase">Spielplan</h2>
          <div className="mt-[3mm] grid grid-cols-2 gap-[2mm]">
            {matches.map((match) => {
              const home = resolveLiveTeam(data.teamMap, match.homeApplicationId, match.homeExternalTeamId);
              const away = resolveLiveTeam(data.teamMap, match.awayApplicationId, match.awayExternalTeamId);
              return <div key={match.id} className="flex items-center justify-between gap-[2mm] rounded-[2mm] border border-line px-[3mm] py-[2mm] text-[9pt]"><span className="font-semibold">{formatBerlinClock(match.scheduledAt) || "–"}</span><span className="min-w-0 flex-1 truncate text-center">{home.label} – {away.label}</span>{!hideScores && match.homeScore != null ? <strong>{match.homeScore}:{match.awayScore}</strong> : null}</div>;
            })}
          </div>
        </section>
      ) : null}

      {!hideScores && data.groups.length > 0 ? (
        <section className="mt-[7mm]">
          <h2 className="font-display text-[16pt] font-bold tracking-wide uppercase">{data.groups[0]?.name ?? "Tabelle"}</h2>
          <p className="mt-[2mm] text-[9pt] text-muted">Aktueller Stand: {data.groups[0]?.standings.slice(0, 5).map((row) => `${row.rank}. ${row.team.label} (${row.points})`).join(" · ") || "Noch keine Ergebnisse"}</p>
        </section>
      ) : null}

      {sponsors.partners.length > 0 ? (
        <footer className="mt-[9mm] border-t border-line pt-[4mm]">
          <p className="text-[7pt] font-bold tracking-wider text-muted uppercase">Unsere Partner</p>
          <div className="mt-[2mm] flex flex-wrap gap-[4mm]">
            {sponsors.partners.map((partner) => <div key={partner.id} className="relative h-[12mm] w-[28mm]">{partner.logoUrl ? <Image src={partner.logoUrl} alt={`${partner.name} Logo`} fill className="object-contain" unoptimized /> : <span className="text-[8pt] font-bold">{partner.name}</span>}</div>)}
          </div>
        </footer>
      ) : null}
    </main>
  );
}
