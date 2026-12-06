/**
 * Release 7.1 Owner Acceptance (P1) — user-facing copy when a 7.1 migration/RPC
 * is not applied yet (Preview ≈ Prod). Detection stays on `isMissingRelationError`;
 * end-user copy must stay Owner-/Freigabe-oriented (no technical DB tooling).
 */

import { isMissingRelationError } from "@/lib/db/errors";

/** Central Owner-facing hint for expected missing 7.1 migrations/RPCs. */
export const MIGRATION_UNAVAILABLE_HINT =
  "Diese Funktion steht nach der nächsten Systemaktualisierung zur Verfügung.";

/** @deprecated Prefer MIGRATION_UNAVAILABLE_HINT — kept as aliases for call sites. */
export const RESULT_RESET_MIGRATION_UNAVAILABLE_MESSAGE = MIGRATION_UNAVAILABLE_HINT;
export const CONTROL_HQ_MIGRATION_UNAVAILABLE_MESSAGE = MIGRATION_UNAVAILABLE_HINT;
export const LIVE_MESSAGES_MIGRATION_UNAVAILABLE_MESSAGE = MIGRATION_UNAVAILABLE_HINT;
export const HELPER_TOKENS_MIGRATION_UNAVAILABLE_MESSAGE = MIGRATION_UNAVAILABLE_HINT;
export const RESULTS_BOARD_MIGRATION_UNAVAILABLE_MESSAGE = MIGRATION_UNAVAILABLE_HINT;
export const CONTROL_TIME_MIGRATION_UNAVAILABLE_MESSAGE = MIGRATION_UNAVAILABLE_HINT;
export const CONTROL_ASSISTANT_MIGRATION_UNAVAILABLE_MESSAGE = MIGRATION_UNAVAILABLE_HINT;

/**
 * Map a missing-relation / missing-RPC PostgREST error to the central
 * user message. Returns null when the error is not a migration gap
 * (auth/network/validation must keep their own messages).
 */
export function messageForMissingMigration(
  error: { message?: string; code?: string } | null | undefined,
  _featureMessage: string = MIGRATION_UNAVAILABLE_HINT,
): string | null {
  if (!isMissingRelationError(error ?? null)) {
    return null;
  }
  return MIGRATION_UNAVAILABLE_HINT;
}
