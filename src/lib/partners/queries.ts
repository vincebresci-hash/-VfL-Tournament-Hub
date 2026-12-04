import { createClient } from "@/lib/supabase/server";
import { isMissingRelationError } from "@/lib/db/errors";
import {
  comparePartnersForPublicOrder,
  toPartner,
  toPublicPartner,
} from "@/lib/partners/partner";
import type { PartnerRow, TournamentPartnerRow } from "@/lib/supabase/database";
import type {
  Partner,
  PublicPartner,
  SponsorSurface,
  TournamentSponsorAssignment,
  TournamentSponsors,
} from "@/types/partner";

const PARTNER_SELECT =
  "id, name, logo_url, website_url, description, is_active, sort_order, created_at, updated_at";

const TOURNAMENT_SPONSOR_SELECT =
  "partner_id, role, sort_order, show_live, show_public, show_pdf, show_poster";

/**
 * Active partners for public homepage + /partner.
 * RLS additionally enforces is_active = true for anon.
 * Unchanged by Phase 2A tournament assignments.
 */
export async function listPublicActivePartners(): Promise<PublicPartner[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("partners")
    .select(PARTNER_SELECT)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true })
    .order("id", { ascending: true });

  if (error || !data) {
    return [];
  }

  return (data as PartnerRow[])
    .map(toPublicPartner)
    .filter((partner) => Boolean(partner.name.trim()))
    .sort(comparePartnersForPublicOrder);
}

/**
 * Active partners assigned to a specific tournament (Phase 2C foundation).
 * Inactive assigned partners are excluded. Empty when none / table missing.
 */
export async function listPublicActivePartnersForTournament(
  tournamentId: string,
): Promise<PublicPartner[]> {
  const sponsors = await listTournamentSponsorsForSurface(tournamentId, "public");
  return sponsors.mainSponsor
    ? [sponsors.mainSponsor, ...sponsors.partners]
    : sponsors.partners;
}

export async function listTournamentSponsorsForSurface(
  tournamentId: string,
  surface: SponsorSurface,
): Promise<TournamentSponsors> {
  const id = tournamentId?.trim();
  if (!id) {
    return { mainSponsor: null, partners: [] };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournament_partners")
    .select(`${TOURNAMENT_SPONSOR_SELECT}, partners!inner(${PARTNER_SELECT})`)
    .eq("tournament_id", id)
    .eq("partners.is_active", true);

  if (error || !data) {
    return { mainSponsor: null, partners: [] };
  }

  type JoinRow = {
    partner_id: string;
    role: "main" | "partner";
    sort_order: number;
    show_live: boolean;
    show_public: boolean;
    show_pdf: boolean;
    show_poster: boolean;
    partners: PartnerRow | PartnerRow[] | null;
  };

  const visibilityKey = {
    live: "show_live",
    public: "show_public",
    pdf: "show_pdf",
    poster: "show_poster",
  }[surface] as "show_live" | "show_public" | "show_pdf" | "show_poster";

  const assignments = (data as JoinRow[])
    .filter((row) => row[visibilityKey] !== false)
    .map((row) => {
      const partner = Array.isArray(row.partners) ? row.partners[0] : row.partners;
      return partner
        ? {
            partner: toPublicPartner(partner),
            role: row.role ?? "partner",
            sortOrder: row.sort_order ?? 0,
          }
        : null;
    })
    .filter(
      (entry): entry is { partner: PublicPartner; role: "main" | "partner"; sortOrder: number } =>
        Boolean(entry?.partner.name.trim()),
    )
    .sort(
      (a, b) =>
        a.sortOrder - b.sortOrder ||
        comparePartnersForPublicOrder(a.partner, b.partner),
    );

  return {
    mainSponsor:
      assignments.find((assignment) => assignment.role === "main")?.partner ?? null,
    partners: assignments
      .filter((assignment) => assignment.role !== "main")
      .map((assignment) => assignment.partner),
  };
}

export async function listAdminPartners(): Promise<{
  partners: Partner[];
  ready: boolean;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("partners")
    .select(PARTNER_SELECT)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true })
    .order("id", { ascending: true });

  if (error || !data) {
    return { partners: [], ready: !isMissingRelationError(error) };
  }

  return {
    partners: (data as PartnerRow[]).map(toPartner),
    ready: true,
  };
}

export async function getAdminPartner(id: string): Promise<Partner | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("partners")
    .select(PARTNER_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return toPartner(data as PartnerRow);
}

export type AdminTournamentPartnerAssignmentState = {
  /** Active partners available for new assignment checkboxes. */
  availableActivePartners: Partner[];
  /** Currently assigned partners (active + inactive). */
  assignedPartners: Partner[];
  assignedPartnerIds: string[];
  /** Assigned partners that are inactive (Phase 2B "inaktiv" label). */
  inactiveAssignedPartners: Partner[];
  assignments: TournamentSponsorAssignment[];
  ready: boolean;
};

/**
 * Admin foundation for Phase 2B assignment UI.
 * Requires tournaments.manage (+ partners_select_tournament_manage) for inactive rows.
 * No mutation — read-only.
 */
export async function getAdminTournamentPartnerAssignmentState(
  tournamentId: string,
): Promise<AdminTournamentPartnerAssignmentState> {
  const empty: AdminTournamentPartnerAssignmentState = {
    availableActivePartners: [],
    assignedPartners: [],
    assignedPartnerIds: [],
    inactiveAssignedPartners: [],
    assignments: [],
    ready: false,
  };

  const id = tournamentId?.trim();
  if (!id) {
    return empty;
  }

  const supabase = await createClient();

  const [partnersResult, assignmentsResult] = await Promise.all([
    supabase
      .from("partners")
      .select(PARTNER_SELECT)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true })
      .order("id", { ascending: true }),
    supabase
      .from("tournament_partners")
      .select(`id, tournament_id, created_at, ${TOURNAMENT_SPONSOR_SELECT}`)
      .eq("tournament_id", id),
  ]);

  if (partnersResult.error || !partnersResult.data) {
    return {
      ...empty,
      ready: !isMissingRelationError(partnersResult.error),
    };
  }

  if (assignmentsResult.error || !assignmentsResult.data) {
    return {
      ...empty,
      ready: !isMissingRelationError(assignmentsResult.error),
    };
  }

  const allPartners = (partnersResult.data as PartnerRow[]).map(toPartner);
  const partnerById = new Map(allPartners.map((partner) => [partner.id, partner]));
  const assignmentRows = assignmentsResult.data as TournamentPartnerRow[];
  const assignedIds = new Set(
    assignmentRows.map((row) => row.partner_id),
  );

  const assignments = assignmentRows
    .map((row) => {
      const partner = partnerById.get(row.partner_id);
      if (!partner) return null;
      return {
        partner,
        role: row.role ?? "partner",
        sortOrder: row.sort_order ?? partner.sortOrder,
        showLive: row.show_live ?? true,
        showPublic: row.show_public ?? true,
        showPdf: row.show_pdf ?? true,
        showPoster: row.show_poster ?? true,
      } satisfies TournamentSponsorAssignment;
    })
    .filter((entry): entry is TournamentSponsorAssignment => entry != null)
    .sort(
      (a, b) =>
        Number(b.role === "main") - Number(a.role === "main") ||
        a.sortOrder - b.sortOrder ||
        comparePartnersForPublicOrder(a.partner, b.partner),
    );

  const assignedPartners = allPartners
    .filter((partner) => assignedIds.has(partner.id))
    .sort((a, b) =>
      comparePartnersForPublicOrder(
        { id: a.id, name: a.name, sortOrder: a.sortOrder },
        { id: b.id, name: b.name, sortOrder: b.sortOrder },
      ),
    );

  const availableActivePartners = allPartners.filter((partner) => partner.isActive);
  const inactiveAssignedPartners = assignedPartners.filter((partner) => !partner.isActive);

  return {
    availableActivePartners,
    assignedPartners,
    assignedPartnerIds: assignedPartners.map((partner) => partner.id),
    inactiveAssignedPartners,
    assignments,
    ready: true,
  };
}
