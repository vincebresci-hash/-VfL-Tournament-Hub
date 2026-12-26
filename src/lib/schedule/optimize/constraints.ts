/**
 * Hard-constraint checks for Module C. Never silently relax.
 * Reuses detectConflicts for field/team overlap; rest is a hard optimizer rule.
 */

import {
  detectConflicts,
  matchRecordToConflictInput,
  type ConflictMatchInput,
} from "@/lib/control/conflicts/detect-conflicts";
import { pairingKey } from "@/lib/schedule/league-pairing-guard";
import {
  isFrozenMatch,
  matchTeamIds,
  optimizerPairingKey,
  parseMs,
  windowsOverlap,
} from "@/lib/schedule/optimize/identity";
import type {
  OptimizerAssignment,
  OptimizerConflictSummary,
  OptimizerField,
  OptimizerInput,
  OptimizerMatch,
} from "@/lib/schedule/optimize/types";
import type { TournamentMatchRecord } from "@/types/schedule";

const MINUTE_MS = 60_000;

export function applyAssignments(
  matches: readonly OptimizerMatch[],
  assignments: readonly OptimizerAssignment[],
): OptimizerMatch[] {
  const byId = new Map(assignments.map((row) => [row.matchId, row]));
  return matches.map((match) => {
    const next = byId.get(match.id);
    if (!next) {
      return match;
    }
    return {
      ...match,
      fieldId: next.fieldId,
      scheduledAt: next.scheduledAt,
      homeId: next.homeId,
      awayId: next.awayId,
    };
  });
}

export function toOriginalAssignments(matches: readonly OptimizerMatch[]): OptimizerAssignment[] {
  return matches.map((match) => ({
    matchId: match.id,
    fieldId: match.fieldId,
    scheduledAt: match.scheduledAt,
    homeId: match.homeId,
    awayId: match.awayId,
  }));
}

function asConflictRecord(match: OptimizerMatch, tournamentId: string): TournamentMatchRecord {
  return {
    id: match.id,
    tournamentId,
    groupId: match.groupId,
    fieldId: match.fieldId,
    homeApplicationId: match.homeId,
    awayApplicationId: match.awayId,
    homeExternalTeamId: null,
    awayExternalTeamId: null,
    scheduledAt: match.scheduledAt,
    durationMinutes: match.durationMinutes,
    homeScore: null,
    awayScore: null,
    status: match.status,
    phase: match.phase,
    sortOrder: match.sortOrder,
    round: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
    decidedBy: "regular",
    homePenalties: null,
    awayPenalties: null,
    pausedAt: match.pausedAt ?? null,
  };
}

function isBambiniDualPair(
  format: OptimizerInput["format"],
  dual3v3: boolean,
  a: OptimizerMatch,
  b: OptimizerMatch,
): boolean {
  if (format !== "bambini" || !dual3v3) {
    return false;
  }
  const keyA = optimizerPairingKey(a);
  const keyB = optimizerPairingKey(b);
  if (!keyA || keyA !== keyB) {
    return false;
  }
  const startA = parseMs(a.scheduledAt);
  const startB = parseMs(b.scheduledAt);
  if (startA == null || startB == null || startA !== startB) {
    return false;
  }
  return Boolean(a.fieldId && b.fieldId && a.fieldId !== b.fieldId);
}

export function collectHardReasons(
  input: OptimizerInput,
  matches: readonly OptimizerMatch[],
  options: { partial?: boolean } = {},
): string[] {
  const reasons: string[] = [];
  const fieldIds = new Set(input.fields.map((field) => field.id));
  const restMs = input.settings.minimumRestMinutes * MINUTE_MS;

  if (input.fields.length === 0) {
    reasons.push("Keine Spielfelder konfiguriert.");
  }

  if (input.expectedMatchCount != null && matches.length !== input.expectedMatchCount) {
    reasons.push(
      `Spielanzahl ${matches.length} weicht von der erwarteten Anzahl ${input.expectedMatchCount} ab.`,
    );
  }

  const leagueMatches = matches.filter((match) => match.phase !== "knockout");
  if (
    input.expectedLeagueMatchCount != null &&
    leagueMatches.length !== input.expectedLeagueMatchCount
  ) {
    reasons.push(
      `Ligaspielanzahl ${leagueMatches.length} weicht von ${input.expectedLeagueMatchCount} ab.`,
    );
  }

  const pairingCounts = new Map<string, string[]>();
  for (const match of leagueMatches) {
    if (!match.homeId || !match.awayId) {
      continue;
    }
    if (match.homeId === match.awayId) {
      reasons.push(`Spiel ${match.id} setzt eine Mannschaft gegen sich selbst.`);
      continue;
    }
    const key = pairingKey(match.homeId, match.awayId);
    const list = pairingCounts.get(key) ?? [];
    list.push(match.id);
    pairingCounts.set(key, list);
  }
  for (const [key, ids] of pairingCounts) {
    if (input.format === "bambini" && input.dual3v3 && ids.length === 2) {
      continue;
    }
    if (ids.length > 1) {
      reasons.push(`Unerlaubte Doppelpaarung (${ids.join(", ")}).`);
    }
    void key;
  }

  const originalById = new Map(input.matches.map((match) => [match.id, match]));
  for (const match of matches) {
    const original = originalById.get(match.id);
    if (!original) {
      reasons.push(`Unbekanntes Spiel ${match.id} — Topologie darf nicht geändert werden.`);
      continue;
    }
    if (original.groupId !== match.groupId || original.phase !== match.phase || original.round !== match.round) {
      reasons.push(`Spiel ${match.id} hat Gruppe oder KO-Zuordnung verändert.`);
    }
    if (isFrozenMatch(original)) {
      if (
        original.fieldId !== match.fieldId ||
        original.scheduledAt !== match.scheduledAt ||
        original.homeId !== match.homeId ||
        original.awayId !== match.awayId
      ) {
        reasons.push(`Gesperrtes Spiel ${match.id} wurde verschoben oder verändert.`);
      }
    }
    if (match.status !== "cancelled") {
      const incomplete = !match.scheduledAt || parseMs(match.scheduledAt) == null || !match.fieldId;
      if (options.partial && incomplete) {
        continue;
      }
      if (!match.scheduledAt || parseMs(match.scheduledAt) == null) {
        reasons.push(`Spiel ${match.id} hat keine gültige Anstoßzeit.`);
      }
      if (!match.fieldId || !fieldIds.has(match.fieldId)) {
        reasons.push(`Spiel ${match.id} liegt auf einem ungültigen oder fehlenden Feld.`);
      }
    }
  }

  type Windowed = { match: OptimizerMatch; start: number; end: number };
  const windows: Windowed[] = [];
  for (const match of matches) {
    if (match.status === "cancelled") {
      continue;
    }
    const start = parseMs(match.scheduledAt);
    if (start == null) {
      continue;
    }
    windows.push({
      match,
      start,
      end: start + match.durationMinutes * MINUTE_MS,
    });
  }

  for (let i = 0; i < windows.length; i += 1) {
    for (let j = i + 1; j < windows.length; j += 1) {
      const a = windows[i]!;
      const b = windows[j]!;
      if (!windowsOverlap(a.start, a.end, b.start, b.end)) {
        continue;
      }
      if (a.match.fieldId && a.match.fieldId === b.match.fieldId) {
        reasons.push(`Feldüberschneidung zwischen ${a.match.id} und ${b.match.id}.`);
      }
      if (isBambiniDualPair(input.format, Boolean(input.dual3v3), a.match, b.match)) {
        continue;
      }
      const teamsA = new Set(matchTeamIds(a.match));
      for (const teamId of matchTeamIds(b.match)) {
        if (teamsA.has(teamId)) {
          reasons.push(`Mannschaft ${teamId} ist gleichzeitig in ${a.match.id} und ${b.match.id} angesetzt.`);
        }
      }
    }
  }

  const byTeam = new Map<string, Windowed[]>();
  for (const window of windows) {
    for (const teamId of matchTeamIds(window.match)) {
      const list = byTeam.get(teamId) ?? [];
      list.push(window);
      byTeam.set(teamId, list);
    }
  }
  for (const [teamId, list] of byTeam) {
    const ordered = [...list].sort((a, b) => a.start - b.start || a.match.id.localeCompare(b.match.id));
    for (let i = 1; i < ordered.length; i += 1) {
      const prev = ordered[i - 1]!;
      const next = ordered[i]!;
      if (
        input.format === "bambini" &&
        input.dual3v3 &&
        isBambiniDualPair(input.format, true, prev.match, next.match)
      ) {
        continue;
      }
      if (next.start < prev.end + restMs) {
        reasons.push(
          `Mindestpause von ${input.settings.minimumRestMinutes} Minuten für ${teamId} zwischen ${prev.match.id} und ${next.match.id} unterschritten.`,
        );
      }
    }
  }

  const groupEnds = windows
    .filter((window) => window.match.phase !== "knockout")
    .map((window) => window.end);
  const lastGroupEnd = groupEnds.length > 0 ? Math.max(...groupEnds) : null;
  const groupStillOpen =
    options.partial &&
    matches.some(
      (match) =>
        match.phase !== "knockout" &&
        match.status !== "cancelled" &&
        (parseMs(match.scheduledAt) == null || !match.fieldId),
    );
  if (
    lastGroupEnd != null &&
    !groupStillOpen &&
    (input.format === "groups-knockout" || input.format === "champions-league")
  ) {
    for (const window of windows) {
      if (window.match.phase === "knockout" && window.start < lastGroupEnd) {
        reasons.push(`KO-Spiel ${window.match.id} beginnt vor Ende der Gruppen-/Ligaphase.`);
      }
    }
  }

  const koOrder = [
    "round-of-16",
    "quarterfinal",
    "semifinal",
    "placement-5",
    "placement-7",
    "third-place",
    "final",
  ];
  for (let i = 0; i < windows.length; i += 1) {
    const later = windows[i]!;
    if (later.match.phase !== "knockout" || !later.match.round) {
      continue;
    }
    const laterRank = koOrder.indexOf(later.match.round);
    if (laterRank < 0) {
      continue;
    }
    for (const earlier of windows) {
      if (earlier.match.phase !== "knockout" || !earlier.match.round) {
        continue;
      }
      const earlierRank = koOrder.indexOf(earlier.match.round);
      if (earlierRank < 0 || earlierRank >= laterRank) {
        continue;
      }
      if (later.start < earlier.end) {
        reasons.push(`KO-Spiel ${later.match.id} beginnt vor Abschluss der Vorrunde ${earlier.match.round}.`);
      }
    }
  }

  return unique(reasons);
}

export function evaluateConflicts(
  input: OptimizerInput,
  matches: readonly OptimizerMatch[],
): OptimizerConflictSummary {
  const records = matches.map((match) => asConflictRecord(match, "optimize"));
  const conflictMatches: ConflictMatchInput[] = records.map((record, index) => {
    const mapped = matchRecordToConflictInput(record);
    const source = matches[index]!;
    return {
      ...mapped,
      homeTeamId: source.homeId,
      awayTeamId: source.awayId,
    };
  });
  const detected = detectConflicts({
    matches: conflictMatches,
    fields: input.fields.map((field) => ({ id: field.id, name: field.name })),
    nowIso: input.nowIso,
    settings: { minimumRestMinutes: input.settings.minimumRestMinutes },
  });

  const filtered = detected.filter((issue) => {
    if (issue.kind !== "team_double_booked") {
      return true;
    }
    if (input.format !== "bambini" || !input.dual3v3) {
      return true;
    }
    const involved = matches.filter((match) => issue.matchIds.includes(match.id));
    if (involved.length === 2 && isBambiniDualPair(input.format, true, involved[0]!, involved[1]!)) {
      return false;
    }
    return true;
  });

  const hard = collectHardReasons(input, matches);
  const restHard = hard.filter((reason) => reason.includes("Mindestpause")).length;
  return {
    criticalCount: filtered.filter((issue) => issue.severity === "critical").length + restHard,
    warningCount: filtered.filter((issue) => issue.severity === "warning").length,
    restHardViolations: restHard,
    messages: unique([...filtered.filter((issue) => issue.severity === "critical").map((issue) => issue.title), ...hard]),
  };
}

export function isHardFeasible(input: OptimizerInput, matches: readonly OptimizerMatch[]): boolean {
  return collectHardReasons(input, matches).length === 0;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

export function fieldName(fields: readonly OptimizerField[], fieldId: string | null): string {
  if (!fieldId) {
    return "Ohne Feld";
  }
  return fields.find((field) => field.id === fieldId)?.name ?? fieldId;
}
