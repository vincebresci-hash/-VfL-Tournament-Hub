"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireTournamentsManage } from "@/lib/rbac/action-access";
import { toUserFacingDbError } from "@/lib/db/errors";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function setTournamentLivePublishedAction(
  tournamentId: string,
  published: boolean,
): Promise<{ error: string | null; publishedAt?: string | null }> {
  const access = await requireTournamentsManage();
  if (access.error || !access.session) return { error: access.error };

  const id = tournamentId.trim();
  if (!UUID_RE.test(id)) return { error: "Ungültiges Turnier." };
  const supabase = await createClient();
  const { data: tournament, error: loadError } = await supabase
    .from("tournaments")
    .select("id, archived_at")
    .eq("id", id)
    .maybeSingle();
  if (loadError || !tournament) return { error: "Turnier nicht gefunden." };
  if (published && tournament.archived_at) {
    return { error: "Archivierte Turniere können nicht veröffentlicht werden." };
  }

  if (published) {
    const { data: match, error: matchError } = await supabase
      .from("tournament_matches")
      .select("id")
      .eq("tournament_id", id)
      .limit(1)
      .maybeSingle();
    if (matchError) {
      return { error: toUserFacingDbError("Der Spielplan konnte nicht geprüft werden.", matchError) };
    }
    if (!match) return { error: "Live-Freigabe erst nach dem Speichern eines Spielplans möglich." };
  }

  const publishedAt = published ? new Date().toISOString() : null;
  const { data: updated, error } = await supabase
    .from("tournaments")
    .update({ live_published_at: publishedAt })
    .eq("id", id)
    .select("id, live_published_at")
    .maybeSingle();
  if (error) {
    return { error: toUserFacingDbError("Die Live-Freigabe konnte nicht gespeichert werden.", error) };
  }

  // RLS can return zero updated rows without an error. Never report success
  // unless the persisted publication version matches the requested value.
  const persistedAt = updated?.live_published_at ?? null;
  if (!updated || (publishedAt === null ? persistedAt !== null :
      persistedAt === null || Date.parse(persistedAt) !== Date.parse(publishedAt))) {
    return { error: "Die Live-Freigabe konnte nicht bestätigt werden." };
  }

  // Publishing/withdrawing must invalidate cached visibility immediately.
  updateTag("public-live-snapshots");
  revalidatePath(`/live/${id}`);
  revalidatePath(`/live/snapshot/${id}`);
  revalidatePath("/live");
  revalidatePath(`/admin/turniere/${id}`);
  revalidatePath(`/admin/turniere/${id}/bearbeiten`);
  return { error: null, publishedAt: persistedAt };
}
