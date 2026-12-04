import { createClient } from "@/lib/supabase/server";
import { tournamentCompetitionEditLock } from "@/lib/schedule/tournament-edit-lock";

/**
 * R7 Phase D — authoritative server-side guard: reject competition-data
 * mutations (groups, schedule, matches, results, knockout) when the tournament
 * is completed or archived. Call it in every mutating server action AFTER the
 * RBAC check and BEFORE writing. This is server-enforced, not button-only, so a
 * direct or parallel request cannot bypass a disabled UI control.
 *
 * It does NOT guard the completion or reopen actions themselves: completing sets
 * the lock, reopening clears it.
 */
export async function requireEditableTournament(
  tournamentId: string,
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .select("status, lifecycle_state, archived_at")
    .eq("id", tournamentId)
    .maybeSingle();

  if (error || !data) {
    return { error: "Das Turnier wurde nicht gefunden." };
  }

  const lock = tournamentCompetitionEditLock({
    status: data.status,
    lifecycleState: data.lifecycle_state as string | null,
    archivedAt: data.archived_at,
  });

  return { error: lock.locked ? lock.reason : null };
}
