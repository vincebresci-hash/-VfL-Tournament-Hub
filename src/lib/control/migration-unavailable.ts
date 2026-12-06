/**
 * Release 7.1 Phase K — user-facing copy when a 7.1 migration/RPC is not
 * applied yet (Preview ≈ Prod). Detection stays on `isMissingRelationError`;
 * end-user copy must stay Owner-/Freigabe-oriented (no technical DB tooling).
 */

import { isMissingRelationError } from "@/lib/db/errors";

/** Result-reset RPCs (`…123000`) not yet freigegeben. */
export const RESULT_RESET_MIGRATION_UNAVAILABLE_MESSAGE =
  "Die Ergebnisreset-Funktion ist noch nicht freigeschaltet. Sie steht nach der nächsten Systemaktualisierung zur Verfügung.";

export const CONTROL_HQ_MIGRATION_UNAVAILABLE_MESSAGE =
  "Die Turniersteuerung ist für dieses Turnier noch nicht verfügbar. Bitte den Owner bzw. die technische Freigabe abwarten — es ist keine Aktion von dir nötig.";

export const LIVE_MESSAGES_MIGRATION_UNAVAILABLE_MESSAGE =
  "Live-Mitteilungen sind für dieses Turnier noch nicht verfügbar. Bitte den Owner bzw. die technische Freigabe abwarten — es ist keine Aktion von dir nötig.";

export const HELPER_TOKENS_MIGRATION_UNAVAILABLE_MESSAGE =
  "Helfer-Zugänge sind für dieses Turnier noch nicht verfügbar. Bitte den Owner bzw. die technische Freigabe abwarten — es ist keine Aktion von dir nötig.";

export const RESULTS_BOARD_MIGRATION_UNAVAILABLE_MESSAGE =
  "Die Ergebnisverwaltung ist für dieses Turnier noch nicht verfügbar. Bitte später erneut versuchen oder die Freigabe der Datenbank-Aktualisierung abwarten.";

export const CONTROL_TIME_MIGRATION_UNAVAILABLE_MESSAGE =
  "Zeitsteuerung und Vorhersagen sind für dieses Turnier noch nicht verfügbar. Bitte den Owner bzw. die technische Freigabe abwarten — es ist keine Aktion von dir nötig.";

export const CONTROL_ASSISTANT_MIGRATION_UNAVAILABLE_MESSAGE =
  "Assistenten-Vorschläge sind für dieses Turnier noch nicht verfügbar. Bitte den Owner bzw. die technische Freigabe abwarten — es ist keine Aktion von dir nötig.";

/**
 * Map a missing-relation / missing-RPC PostgREST error to a feature-specific
 * user message. Returns null when the error is not a migration gap.
 */
export function messageForMissingMigration(
  error: { message?: string; code?: string } | null | undefined,
  featureMessage: string,
): string | null {
  if (!isMissingRelationError(error ?? null)) {
    return null;
  }
  return featureMessage;
}
