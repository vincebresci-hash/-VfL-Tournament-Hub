/**
 * CL Release 6.2 P1 — ONE tournament-wide game numbering shared by the admin
 * cockpit, the public page, the PDF and (later) the live view. League/group
 * games are numbered first in schedule order, then the knockout games continue
 * the sequence (so an 11-team example runs 1–22 for the league and 23–30 for the
 * end round). Round-internal labels (VF 1, HF 2) stay separate. Stable database
 * ids are never changed.
 */

export type NumberableMatch = {
  id: string;
  phase?: string | null;
  scheduledAt?: string | null;
  sortOrder?: number | null;
};

function bySchedule(a: NumberableMatch, b: NumberableMatch): number {
  return (
    (a.scheduledAt ?? "~").localeCompare(b.scheduledAt ?? "~") ||
    (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  );
}

export function assignTournamentGameNumbers(
  matches: readonly NumberableMatch[],
): Map<string, number> {
  const league = matches.filter((match) => match.phase !== "knockout").slice().sort(bySchedule);
  const knockout = matches.filter((match) => match.phase === "knockout").slice().sort(bySchedule);
  const numbers = new Map<string, number>();
  [...league, ...knockout].forEach((match, index) => numbers.set(match.id, index + 1));
  return numbers;
}
