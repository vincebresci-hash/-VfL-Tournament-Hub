import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

function read(relativePath: string) {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`tournament-partners-public-checks: ${message}`);
  }
}

/**
 * Static wiring checks for tournament-scoped sponsors (main vs partner) on
 * public detail / live / PDF / poster surfaces. Homepage + /partner stay on
 * the global active partners list.
 */
export function runTournamentPartnersPublicChecks() {
  const tournamentDetail = read("src/app/turniere/[slug]/page.tsx");
  const section = read(
    "src/components/tournaments/TournamentPartnersSection.tsx",
  );
  const sponsorSection = read(
    "src/components/sponsors/TournamentSponsorSection.tsx",
  );
  const stage = read("src/components/tournaments/TournamentPublicStage.tsx");
  const queries = read("src/lib/partners/queries.ts");
  const partnerLib = read("src/lib/partners/partner.ts");
  const partnerGrid = read("src/components/partners/PartnerLogoGrid.tsx");
  const infoSection = read("src/components/home/InfoSection.tsx");
  const partnerPage = read("src/app/partner/page.tsx");
  const livePage = read("src/app/live/[publicId]/page.tsx");
  const pdfPage = read("src/app/admin/turniere/[id]/spielplan/pdf/page.tsx");
  const posterPage = read("src/app/live/[publicId]/poster/[format]/page.tsx");
  const pdfDocument = read("src/components/admin/SchedulePdfDocument.tsx");
  const assignmentCard = read(
    "src/components/admin/TournamentPartnerAssignmentCard.tsx",
  );
  const assignmentActions = read(
    "src/lib/partners/tournament-partner-assignment-actions.ts",
  );
  const partnerActions = read("src/lib/partners/actions.ts");
  const tournamentAdminForm = read(
    "src/components/admin/TournamentAdminForm.tsx",
  );
  const phase2a = read(
    "supabase/migrations/20260918210000_tournament_partners_phase2a.sql",
  );
  const phase2ba = read(
    "supabase/migrations/20260919200000_set_tournament_partner_assignments_rpc.sql",
  );
  const migrationFiles = readdirSync(join(process.cwd(), "supabase/migrations"))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  // Public tournament detail: surface-aware sponsors (main + partners).
  assert(
    tournamentDetail.includes("listTournamentSponsorsForSurface") &&
      tournamentDetail.includes(
        'listTournamentSponsorsForSurface(tournament.id, "public")',
      ),
    "public tournament detail uses listTournamentSponsorsForSurface(…, public)",
  );
  assert(
    tournamentDetail.includes("TournamentPartnersSection") &&
      tournamentDetail.includes(
        "<TournamentPartnersSection sponsors={tournamentPartners} />",
      ),
    "TournamentPartnersSection rendered with sponsors prop on detail page",
  );
  assert(
    section.includes("TournamentSponsorSection") &&
      section.includes("sponsors: TournamentSponsors") &&
      /if\s*\(\s*!sponsors\.mainSponsor\s*&&\s*sponsors\.partners\.length\s*===\s*0\s*\)\s*return\s*null/.test(
        section,
      ),
    "TournamentPartnersSection wraps TournamentSponsorSection; zero→null",
  );
  assert(
    sponsorSection.includes("Präsentiert von") &&
      sponsorSection.includes("PartnerStrip") &&
      sponsorSection.includes('data-sponsor-role="main"') &&
      sponsorSection.includes("object-contain") &&
      (sponsorSection.includes('tone?: "light" | "dark"') ||
        sponsorSection.includes('tone = "light"')),
    "sponsor section distinguishes main vs partners; logos object-contain; light/dark tone",
  );

  // Surface helper filters tournament_partners + active partners.
  assert(
    queries.includes("export async function listTournamentSponsorsForSurface") &&
      queries.includes('.from("tournament_partners")') &&
      queries.includes('.eq("partners.is_active", true)') &&
      queries.includes("partners!inner") &&
      queries.includes('role: "main" | "partner"') &&
      queries.includes("show_live") &&
      queries.includes("show_public") &&
      queries.includes("show_pdf") &&
      queries.includes("show_poster"),
    "listTournamentSponsorsForSurface filters active partners and surface flags",
  );
  assert(
    partnerLib.includes("comparePartnersForPublicOrder"),
    "deterministic partner ordering helper retained",
  );

  // Live / PDF / poster share the same surface helper (no hardcoded sponsors).
  assert(
    livePage.includes('listTournamentSponsorsForSurface(data.primary.id, "live")'),
    "live page loads tournament sponsors for live surface",
  );
  assert(
    pdfPage.includes('listTournamentSponsorsForSurface(tournament.id, "pdf")'),
    "PDF page loads tournament sponsors for pdf surface",
  );
  assert(
    posterPage.includes('listTournamentSponsorsForSurface(publicId, "poster")'),
    "poster page loads tournament sponsors for poster surface",
  );
  assert(
    pdfDocument.includes("pdf-partners-row") &&
      pdfDocument.includes("objectFit: \"contain\"") &&
      pdfDocument.includes("mainSponsor") &&
      !/KSK|Kreissparkasse/i.test(pdfDocument),
    "PDF renders main + partners with contain fit; no hard-coded sponsor names",
  );

  // Link safety + missing-logo fallback on shared sponsor UI.
  assert(
    sponsorSection.includes('rel="noopener noreferrer sponsored"') &&
      sponsorSection.includes('target="_blank"'),
    "sponsor website links use noopener noreferrer sponsored",
  );
  assert(
    sponsorSection.includes("sponsor.logoUrl") &&
      /sponsor\.logoUrl\s*\?[\s\S]*:[\s\S]*sponsor\.name/.test(sponsorSection),
    "missing-logo falls back to partner name text",
  );

  // Stage remains free of partner imports (partners sit above stage on detail).
  assert(
    !stage.includes("TournamentPartnersSection") &&
      !stage.includes("listTournamentSponsorsForSurface") &&
      !stage.includes("listPublicActivePartnersForTournament"),
    "TournamentPublicStage stays free of partner section wiring",
  );

  const sectionIdx = tournamentDetail.indexOf(
    "<TournamentPartnersSection sponsors={tournamentPartners} />",
  );
  const factsIdx = tournamentDetail.indexOf("<TournamentInfoGrid");
  const stageIdx = tournamentDetail.indexOf("<TournamentPublicStage");
  assert(
    sectionIdx > 0 && factsIdx > sectionIdx && stageIdx > factsIdx,
    "Partner section rendered after hero and before facts grid",
  );

  // Homepage /partner unchanged (global active list, not tournament assignments).
  assert(
    infoSection.includes("HOMEPAGE_PARTNER_PREVIEW_LIMIT = 3") &&
      infoSection.includes("listPublicActivePartners()") &&
      !infoSection.includes("listTournamentSponsorsForSurface"),
    "homepage Partner section + max-3 unchanged",
  );
  assert(
    partnerPage.includes("listPublicActivePartners") &&
      partnerPage.includes('size="page"') &&
      !partnerPage.includes("listTournamentSponsorsForSurface") &&
      !partnerPage.includes("TournamentPartnersSection"),
    "/partner unchanged global list",
  );
  assert(
    partnerGrid.includes("object-contain") &&
      partnerGrid.includes('rel="noopener noreferrer"'),
    "PartnerLogoGrid keep contain + safe links for homepage/partner",
  );

  // Admin assignment + partner management boundaries.
  assert(
    assignmentCard.includes("Partner & Sponsoren") &&
      assignmentActions.includes("set_tournament_sponsor_assignments") &&
      assignmentActions.includes("requireTournamentsManage"),
    "admin Partner assignment unchanged",
  );
  assert(
    partnerActions.includes("requirePartnersManage") &&
      partnerActions.includes("updatePartnerLogoAction") &&
      !tournamentAdminForm.includes("TournamentPartnersSection"),
    "Partner Management V1 mutation gates unchanged",
  );

  // Facts presentation retained.
  const infoGrid = read("src/components/tournaments/TournamentInfoGrid.tsx");
  assert(
    tournamentDetail.includes('label: "Max. Teams"') &&
      tournamentDetail.includes("getDisplayCapacity(tournament)") &&
      infoGrid.includes('fact.label === "Max. Teams"') &&
      tournamentDetail.includes("<TournamentInfoGrid"),
    "facts retained via TournamentInfoGrid; Max. Teams presentation-only",
  );

  // No partner migration drift in this audit pass.
  const partnerMigrations = migrationFiles.filter((name) =>
    /partner/i.test(name),
  );
  assert(
    partnerMigrations.length === 3 &&
      partnerMigrations.includes("20260918200000_partners_management_v1.sql") &&
      partnerMigrations.includes(
        "20260918210000_tournament_partners_phase2a.sql",
      ) &&
      partnerMigrations.includes(
        "20260919200000_set_tournament_partner_assignments_rpc.sql",
      ),
    "partner migrations unchanged (no new partner migration)",
  );
  assert(
    phase2a.includes("CREATE TABLE IF NOT EXISTS public.tournament_partners") &&
      phase2ba.includes(
        "CREATE OR REPLACE FUNCTION public.set_tournament_partner_assignments(",
      ),
    "Phase 2A / Phase 2B-A migrations unchanged presence",
  );
  assert(
    !tournamentDetail.includes("service_role") &&
      !section.includes("service_role") &&
      !sponsorSection.includes("service_role"),
    "no service_role on public Partner display",
  );

  return "ok";
}
