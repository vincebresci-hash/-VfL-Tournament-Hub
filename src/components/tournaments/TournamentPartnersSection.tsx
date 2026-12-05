import { TournamentSponsorSection } from "@/components/sponsors/TournamentSponsorSection";
import type { TournamentSponsors } from "@/types/partner";

export function TournamentPartnersSection({ sponsors }: { sponsors: TournamentSponsors }) {
  if (!sponsors.mainSponsor && sponsors.partners.length === 0) return null;
  return (
    <div className="mt-4 sm:mt-5">
      <TournamentSponsorSection sponsors={sponsors} />
    </div>
  );
}
