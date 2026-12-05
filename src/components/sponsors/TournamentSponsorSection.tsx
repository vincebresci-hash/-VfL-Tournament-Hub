import Image from "next/image";
import type { PublicPartner, TournamentSponsors } from "@/types/partner";
import { cn } from "@/lib/cn";

function SponsorLink({ sponsor, className }: { sponsor: PublicPartner; className?: string }) {
  const content = sponsor.logoUrl ? (
    <Image
      src={sponsor.logoUrl}
      alt={`${sponsor.name} Logo`}
      fill
      className="object-contain"
      sizes="(max-width: 640px) 140px, 220px"
      unoptimized
    />
  ) : (
    <span className="px-3 text-center font-display text-sm font-bold tracking-wide text-ink uppercase">
      {sponsor.name}
    </span>
  );

  const classes = cn("relative flex items-center justify-center overflow-hidden bg-white", className);
  return sponsor.websiteUrl ? (
    <a
      href={sponsor.websiteUrl}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className={classes}
      aria-label={`${sponsor.name} – Website öffnen`}
    >
      {content}
    </a>
  ) : (
    <div className={classes}>{content}</div>
  );
}

export function MainSponsor({ sponsor, compact = false }: { sponsor: PublicPartner; compact?: boolean }) {
  return (
    <div className={cn("rounded-xl border border-white/15 bg-white p-3 text-navy shadow-sm", compact ? "max-w-[320px]" : "w-full max-w-[520px]")}>
      <p className="mb-2 text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">Präsentiert von</p>
      <SponsorLink sponsor={sponsor} className={compact ? "h-20 w-full px-2 py-1" : "h-28 w-full px-3 py-2 sm:h-32"} />
    </div>
  );
}

export function PartnerStrip({ partners }: { partners: PublicPartner[] }) {
  if (partners.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2.5" aria-label="Weitere Partner">
      {partners.map((partner) => (
        <SponsorLink
          key={partner.id}
          sponsor={partner}
          className="h-14 w-[132px] rounded-lg border border-line px-2 py-1.5 sm:h-16 sm:w-[164px]"
        />
      ))}
    </div>
  );
}

export function TournamentSponsorSection({
  sponsors,
  tone = "light",
}: {
  sponsors: TournamentSponsors;
  tone?: "light" | "dark";
}) {
  if (!sponsors.mainSponsor && sponsors.partners.length === 0) return null;
  return (
    <section className={cn("rounded-xl p-4 sm:p-5", tone === "dark" ? "bg-white/5" : "border border-line bg-white")} aria-label="Turniersponsoren">
      {sponsors.mainSponsor ? <MainSponsor sponsor={sponsors.mainSponsor} /> : null}
      {sponsors.partners.length > 0 ? (
        <div className={sponsors.mainSponsor ? "mt-4 border-t border-line pt-4" : ""}>
          <p className="mb-2 text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">Partner</p>
          <PartnerStrip partners={sponsors.partners} />
        </div>
      ) : null}
    </section>
  );
}
