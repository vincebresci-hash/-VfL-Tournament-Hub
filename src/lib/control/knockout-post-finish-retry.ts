/** Only retry an explicitly rejected atomic write, never an unknown failure. */
export const KNOCKOUT_WRITE_CONFLICT = "Der Spielstand wurde zwischenzeitlich geändert. Bitte erneut prüfen.";

export async function retryKnockoutWriteConflict(
  attempt: () => Promise<{ error: string | null }>,
): Promise<{ error: string | null }> {
  for (let i = 0; i < 3; i++) {
    const result = await attempt();
    if (result.error !== KNOCKOUT_WRITE_CONFLICT || i === 2) return result;
    // The entire plan must be recomputed from fresh DB state; the rejected
    // transaction wrote nothing. Never replay a stale version/assignment.
  }
  throw new Error("Unreachable retry state");
}
