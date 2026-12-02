export type Partner = {
  id: string;
  name: string;
  logoUrl: string | null;
  websiteUrl: string | null;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type PublicPartner = {
  id: string;
  name: string;
  logoUrl: string | null;
  websiteUrl: string | null;
  description: string | null;
  sortOrder: number;
};

export type PartnerInput = {
  name: string;
  websiteUrl: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
};

export type TournamentSponsorRole = "main" | "partner";
export type SponsorSurface = "live" | "public" | "pdf" | "poster";

export type TournamentSponsorAssignment = {
  partner: Partner;
  role: TournamentSponsorRole;
  sortOrder: number;
  showLive: boolean;
  showPublic: boolean;
  showPdf: boolean;
  showPoster: boolean;
};

export type TournamentSponsorInput = Omit<TournamentSponsorAssignment, "partner"> & {
  partnerId: string;
};

export type TournamentSponsors = {
  mainSponsor: PublicPartner | null;
  partners: PublicPartner[];
};
