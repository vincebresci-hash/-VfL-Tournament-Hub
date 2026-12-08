/**
 * Release 7.1.1 — preview/prod schema compatibility for tournament display names.
 *
 * Preview may run new app code before the display_name migration is applied.
 * Reads must fall back to the legacy column set. Writes stay blocked with a
 * clear migration message until the columns exist.
 */

import { isMissingRelationError } from "@/lib/db/errors";

export const PARTICIPANT_DISPLAY_NAME_MIGRATION_HINT =
  "Die Mannschaftsnamen-Bearbeitung erfordert die Preview-/Staging-Migration (display_name). Bestehende Teilnehmer und Namen bleiben ohne Migration lesbar.";

export const APPLICATION_PARTICIPANT_BASE_COLUMNS =
  "id, club_name, team_name, age_group, birth_year, status, club_id, logo_url, logo_manual_override";
export const APPLICATION_PARTICIPANT_DISPLAY_COLUMNS =
  `${APPLICATION_PARTICIPANT_BASE_COLUMNS}, display_name, display_name_manual_override`;

export const EXTERNAL_PARTICIPANT_BASE_COLUMNS =
  "id, external_source, external_id, name, club_name, team_name, application_id, participation_status, external_active, age_group, birth_year, logo_url, club_id";
export const EXTERNAL_PARTICIPANT_DISPLAY_COLUMNS =
  `${EXTERNAL_PARTICIPANT_BASE_COLUMNS}, display_name, display_name_manual_override`;

export const HELPER_APPLICATION_BASE_COLUMNS = "id, club_id, club_name, team_name";
export const HELPER_APPLICATION_DISPLAY_COLUMNS =
  `${HELPER_APPLICATION_BASE_COLUMNS}, display_name, display_name_manual_override`;
export const HELPER_EXTERNAL_BASE_COLUMNS =
  "id, club_id, club_name, team_name, name, logo_url, logo_manual_override";
export const HELPER_EXTERNAL_DISPLAY_COLUMNS =
  `${HELPER_EXTERNAL_BASE_COLUMNS}, display_name, display_name_manual_override`;

export function isMissingParticipantDisplayNameColumnError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error || !isMissingRelationError(error)) {
    return false;
  }
  const message = (error.message ?? "").toLowerCase();
  return (
    message.includes("display_name") ||
    message.includes("display_name_manual_override")
  );
}

export function participantDisplayNameWriteBlockedMessage(
  error: { message?: string } | null | undefined,
): string {
  if (isMissingParticipantDisplayNameColumnError(error ?? null)) {
    return PARTICIPANT_DISPLAY_NAME_MIGRATION_HINT;
  }
  const detail = error?.message?.slice(0, 180) ?? "Unbekannter Datenbankfehler";
  return `Mannschaftsname konnte nicht gespeichert werden: ${detail}`;
}

type QueryResult<T> = {
  data: T[] | null;
  error: { code?: string; message?: string } | null;
};

/**
 * Try a select that includes display_name columns; on missing-column errors
 * retry without them. Any other error throws — never treat a failed read as [].
 */
export async function selectWithOptionalDisplayNameColumns<T>(input: {
  label: string;
  withDisplayName: () => PromiseLike<QueryResult<T>>;
  withoutDisplayName: () => PromiseLike<QueryResult<T>>;
}): Promise<{ rows: T[]; displayNameSupported: boolean }> {
  const primary = await input.withDisplayName();
  if (!primary.error) {
    return { rows: primary.data ?? [], displayNameSupported: true };
  }
  if (isMissingParticipantDisplayNameColumnError(primary.error)) {
    const fallback = await input.withoutDisplayName();
    if (fallback.error) {
      throw new Error(
        `${input.label} konnten nach Schema-Fallback nicht geladen werden: ${fallback.error.message}`,
      );
    }
    return { rows: fallback.data ?? [], displayNameSupported: false };
  }
  throw new Error(
    `${input.label} konnten nicht geladen werden: ${primary.error.message ?? "Unbekannter Fehler"}`,
  );
}

export type ParticipantDisplayNameColumns = {
  display_name?: string | null;
  display_name_manual_override?: boolean | null;
};

export function displayOverrideFromRow(
  row: ParticipantDisplayNameColumns | Record<string, unknown>,
): { displayName: string | null; displayNameManualOverride: boolean } {
  const record = row as ParticipantDisplayNameColumns;
  return {
    displayName: record.display_name ? String(record.display_name) : null,
    displayNameManualOverride: Boolean(record.display_name_manual_override),
  };
}
