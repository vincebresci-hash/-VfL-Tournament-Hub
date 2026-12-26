import { matchTeamIds, parseMs } from "@/lib/schedule/optimize/identity";
import type {
  OptimizerAssignment,
  OptimizerChangedMatch,
  OptimizerField,
  OptimizerMatch,
  OptimizerSoftMetrics,
  OptimizerTeamRest,
} from "@/lib/schedule/optimize/types";

const MINUTE_MS = 60_000;

function variance(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
}

export function computeTeamRests(matches: readonly OptimizerMatch[]): OptimizerTeamRest[] {
  const byTeam = new Map<string, Array<{ start: number; end: number }>>();
  for (const match of matches) {
    if (match.status === "cancelled") {
      continue;
    }
    const start = parseMs(match.scheduledAt);
    if (start == null) {
      continue;
    }
    const end = start + match.durationMinutes * MINUTE_MS;
    for (const teamId of matchTeamIds(match)) {
      const list = byTeam.get(teamId) ?? [];
      list.push({ start, end });
      byTeam.set(teamId, list);
    }
  }

  return [...byTeam.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([teamId, windows]) => {
      const ordered = [...windows].sort((a, b) => a.start - b.start);
      const rests: number[] = [];
      for (let i = 1; i < ordered.length; i += 1) {
        rests.push(Math.round((ordered[i]!.start - ordered[i - 1]!.end) / MINUTE_MS));
      }
      const first = ordered[0];
      const last = ordered[ordered.length - 1];
      return {
        teamId,
        restsMinutes: rests,
        minRestMinutes: rests.length > 0 ? Math.min(...rests) : null,
        stayMinutes: first && last ? Math.round((last.end - first.start) / MINUTE_MS) : null,
      };
    });
}

export function computeChangedMatches(
  original: readonly OptimizerMatch[],
  next: readonly OptimizerMatch[],
): OptimizerChangedMatch[] {
  const nextById = new Map(next.map((match) => [match.id, match]));
  const changed: OptimizerChangedMatch[] = [];
  for (const match of original) {
    const after = nextById.get(match.id);
    if (!after) {
      continue;
    }
    const swapped = after.homeId !== match.homeId || after.awayId !== match.awayId;
    if (
      after.fieldId !== match.fieldId ||
      after.scheduledAt !== match.scheduledAt ||
      swapped
    ) {
      changed.push({
        matchId: match.id,
        homeId: after.homeId,
        awayId: after.awayId,
        fromFieldId: match.fieldId,
        toFieldId: after.fieldId,
        fromScheduledAt: match.scheduledAt,
        toScheduledAt: after.scheduledAt,
        homeAwaySwapped: swapped,
      });
    }
  }
  return changed;
}

export function computeSoftMetrics(
  original: readonly OptimizerMatch[],
  next: readonly OptimizerMatch[],
  fields: readonly OptimizerField[],
): OptimizerSoftMetrics {
  const rests = computeTeamRests(next);
  const allRests = rests.flatMap((row) => row.restsMinutes);
  const stays = rests.map((row) => row.stayMinutes).filter((value): value is number => value != null);
  const fieldCounts = new Map<string, number>();
  for (const field of fields) {
    fieldCounts.set(field.id, 0);
  }
  let fieldChangeCount = 0;
  const originalById = new Map(original.map((match) => [match.id, match]));
  const lastFieldByTeam = new Map<string, string>();
  const ordered = [...next]
    .filter((match) => match.status !== "cancelled" && match.scheduledAt)
    .sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? "") || a.id.localeCompare(b.id));

  for (const match of ordered) {
    if (match.fieldId) {
      fieldCounts.set(match.fieldId, (fieldCounts.get(match.fieldId) ?? 0) + 1);
    }
    for (const teamId of matchTeamIds(match)) {
      const previous = lastFieldByTeam.get(teamId);
      if (previous && match.fieldId && previous !== match.fieldId) {
        fieldChangeCount += 1;
      }
      if (match.fieldId) {
        lastFieldByTeam.set(teamId, match.fieldId);
      }
    }
  }

  const loads = [...fieldCounts.values()];
  const homeCounts = new Map<string, { home: number; away: number }>();
  for (const match of next) {
    if (match.homeId) {
      const row = homeCounts.get(match.homeId) ?? { home: 0, away: 0 };
      row.home += 1;
      homeCounts.set(match.homeId, row);
    }
    if (match.awayId) {
      const row = homeCounts.get(match.awayId) ?? { home: 0, away: 0 };
      row.away += 1;
      homeCounts.set(match.awayId, row);
    }
  }
  const imbalances = [...homeCounts.values()].map((row) => Math.abs(row.home - row.away));
  const ends = ordered
    .map((match) => {
      const start = parseMs(match.scheduledAt);
      return start == null ? null : start + match.durationMinutes * MINUTE_MS;
    })
    .filter((value): value is number => value != null);
  const changeCount = computeChangedMatches(original, next).length;
  void originalById;

  return {
    restVariance: Number(variance(allRests).toFixed(3)),
    meanRestMinutes: allRests.length
      ? Number((allRests.reduce((sum, value) => sum + value, 0) / allRests.length).toFixed(2))
      : 0,
    meanWaitMinutes: allRests.length
      ? Number((allRests.reduce((sum, value) => sum + value, 0) / allRests.length).toFixed(2))
      : 0,
    fieldLoadSpread: loads.length ? Math.max(...loads) - Math.min(...loads) : 0,
    fieldChangeCount,
    homeAwayImbalance: imbalances.length
      ? Number((imbalances.reduce((sum, value) => sum + value, 0) / imbalances.length).toFixed(2))
      : 0,
    staySpreadMinutes: stays.length ? Math.max(...stays) - Math.min(...stays) : 0,
    endIso: ends.length ? new Date(Math.max(...ends)).toISOString() : null,
    changeCount,
  };
}

export function toAssignments(matches: readonly OptimizerMatch[]): OptimizerAssignment[] {
  return matches.map((match) => ({
    matchId: match.id,
    fieldId: match.fieldId,
    scheduledAt: match.scheduledAt,
    homeId: match.homeId,
    awayId: match.awayId,
  }));
}
