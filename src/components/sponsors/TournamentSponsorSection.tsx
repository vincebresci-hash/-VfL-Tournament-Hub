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
      sizes="(max-width: 640px) 160px, 260px"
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
    <div
      className={cn(
        "rounded-lg border border-white/15 bg-white p-2.5 text-navy shadow-sm",
        compact ? "max-w-[320px]" : "w-full max-w-[480px]",
      )}
      data-sponsor-role="main"
    >
      <p className="mb-1.5 text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">
        Präsentiert von
      </p>
      <SponsorLink
        sponsor={sponsor}
        className={compact ? "h-[4.5rem] w-full px-2 py-1 sm:h-20" : "h-24 w-full px-2.5 py-1.5 sm:h-28"}
      />
    </div>
  );
}

export function PartnerStrip({ partners }: { partners: PublicPartner[] }) {
  if (partners.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Weitere Partner" data-sponsor-role="partners">
      {partners.map((partner) => (
        <SponsorLink
          key={partner.id}
          sponsor={partner}
          className="h-11 w-[100px] rounded-md border border-line px-1.5 py-1 sm:h-12 sm:w-[120px]"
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
    <section
      className={cn("rounded-lg p-3 sm:p-3.5", tone === "dark" ? "bg-white/5" : "border border-line bg-white")}
      aria-label="Turniersponsoren"
    >
      {sponsors.mainSponsor ? <MainSponsor sponsor={sponsors.mainSponsor} /> : null}
      {sponsors.partners.length > 0 ? (
        <div className={sponsors.mainSponsor ? "mt-3 border-t border-line pt-3" : ""}>
          <p className="mb-1.5 text-[10px] font-semibold tracking-[0.14em] text-muted uppercase">Partner</p>
          <PartnerStrip partners={sponsors.partners} />
        </div>
      ) : null}
    </section>
  );
}
