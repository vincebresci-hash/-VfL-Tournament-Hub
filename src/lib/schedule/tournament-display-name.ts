/**
 * Validation helpers for tournament-scoped participant display names.
 * Presentation only — never mutates official club or application source names.
 */

export const TEAM_DISPLAY_NAME_MAX_LENGTH = 80;

export function normalizeTournamentDisplayName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

export function validateTournamentDisplayName(
  raw: string,
): { ok: true; value: string } | { ok: false; message: string } {
  const value = normalizeTournamentDisplayName(raw);
  if (!value) {
    return { ok: false, message: "Der Mannschaftsname darf nicht leer sein." };
  }
  if (value.length > TEAM_DISPLAY_NAME_MAX_LENGTH) {
    return {
      ok: false,
      message: `Der Mannschaftsname darf höchstens ${TEAM_DISPLAY_NAME_MAX_LENGTH} Zeichen haben.`,
    };
  }
  return { ok: true, value };
}

export function displayNamesEqual(a: string, b: string): boolean {
  return (
    normalizeTournamentDisplayName(a).localeCompare(
      normalizeTournamentDisplayName(b),
      "de",
      { sensitivity: "base" },
    ) === 0
  );
}
