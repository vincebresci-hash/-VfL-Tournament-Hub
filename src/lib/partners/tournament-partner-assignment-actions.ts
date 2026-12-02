"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireTournamentsManage } from "@/lib/rbac/action-access";
import { toUserFacingDbError } from "@/lib/db/errors";
import type { Json } from "@/lib/supabase/database";
import type { TournamentSponsorInput } from "@/types/partner";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: string) {
  return UUID_RE.test(value.trim());
}

function mapAssignmentRpcError(message: string): string | null {
  if (message.includes("Nicht autorisiert.")) return "Nicht autorisiert.";
  if (message.includes("Ungültiger Partner.")) return "Ungültiger Partner.";
  if (message.includes("Inaktive Partner können nicht neu zugeordnet werden.")) {
    return "Inaktive Partner können nicht neu zugeordnet werden.";
  }
  if (message.includes("Turnier fehlt.") || message.includes("Turnier nicht gefunden.")) {
    return "Turnier nicht gefunden.";
  }
  if (message.includes("nur ein Hauptsponsor")) {
    return "Es ist nur ein Hauptsponsor erlaubt.";
  }
  if (message.includes("Ungültige Sponsor-Zuordnung.")) {
    return "Ungültige Sponsor-Zuordnung.";
  }
  return null;
}

/** Atomically replaces the tournament-local sponsor presentation. */
export async function setTournamentPartnerAssignmentsAction(
  tournamentId: string,
  assignments: TournamentSponsorInput[],
): Promise<{ error: string | null }> {
  const access = await requireTournamentsManage();
  if (access.error || !access.session) return { error: access.error };

  const id = typeof tournamentId === "string" ? tournamentId.trim() : "";
  if (!id || !isUuid(id)) return { error: "Ungültiges Turnier." };
  if (!Array.isArray(assignments)) return { error: "Ungültige Partner-Auswahl." };

  const normalized: Array<{
    partner_id: string;
    role: "main" | "partner";
    sort_order: number;
    show_live: boolean;
    show_public: boolean;
    show_pdf: boolean;
    show_poster: boolean;
  }> = [];
  const seen = new Set<string>();
  let mainSponsorCount = 0;

  for (const raw of assignments) {
    if (!raw || typeof raw.partnerId !== "string") {
      return { error: "Ungültige Partner-Auswahl." };
    }
    const partnerId = raw.partnerId.trim();
    if (!partnerId || !isUuid(partnerId) || seen.has(partnerId)) {
      return { error: "Ungültige Partner-Auswahl." };
    }
    seen.add(partnerId);
    const role = raw.role === "main" ? "main" : "partner";
    if (role === "main") mainSponsorCount += 1;

    normalized.push({
      partner_id: partnerId,
      role,
      sort_order: Number.isFinite(raw.sortOrder)
        ? Math.min(9999, Math.max(0, Math.trunc(raw.sortOrder)))
        : 0,
      show_live: Boolean(raw.showLive),
      show_public: Boolean(raw.showPublic),
      show_pdf: Boolean(raw.showPdf),
      show_poster: Boolean(raw.showPoster),
    });
  }

  if (mainSponsorCount > 1) return { error: "Es ist nur ein Hauptsponsor erlaubt." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_tournament_sponsor_assignments", {
    p_tournament_id: id,
    p_assignments: normalized as Json,
  });

  if (error) {
    return {
      error:
        mapAssignmentRpcError(error.message ?? "") ??
        toUserFacingDbError("Die Sponsor-Zuordnung konnte nicht gespeichert werden.", error),
    };
  }

  revalidatePath(`/admin/turniere/${id}`);
  revalidatePath(`/admin/turniere/${id}/bearbeiten`);
  revalidatePath(`/live/${id}`);
  revalidatePath("/admin/turniere");
  return { error: null };
}
