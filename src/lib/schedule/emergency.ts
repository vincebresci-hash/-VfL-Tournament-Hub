/**
 * P1 Emergency Schedule Management — pure planners.
 * Never regenerates pairings. Frozen matches stay untouched.
 */

import { detectConflicts, matchRecordToConflictInput } from "@/lib/control/conflicts/detect-conflicts";
import { matchSideParticipantId } from "@/lib/schedule/admin";
import { isFrozenMatch } from "@/lib/schedule/optimize/identity";
import { mapRecordToOptimizerMatch, optimizeSchedule } from "@/lib/schedule/optimize/engine";
import type { OptimizerCompetitionFormat } from "@/lib/schedule/optimize/types";
import type { TournamentFieldRecord, TournamentMatchRecord } from "@/types/schedule";

export type EmergencyMatchPatch = {
  matchId: string;
  fieldId?: string | null;
  scheduledAt?: string | null;
  homeApplicationId?: string | null;
  awayApplicationId?: string | null;
  homeExternalTeamId?: string | null;
  awayExternalTeamId?: string | null;
};

export type EmergencyPreview = {
  ok: boolean;
  reasons: string[];
  patches: EmergencyMatchPatch[];
  frozenMatchIds: string[];
};

function frozenIds(matches: readonly TournamentMatchRecord[]): string[] {
  return matches.filter((match) => isFrozenMatch(mapRecordToOptimizerMatch(match))).map((match) => match.id);
}

function applyPatches(
  matches: readonly TournamentMatchRecord[],
  patches: readonly EmergencyMatchPatch[],
): TournamentMatchRecord[] {
  const byId = new Map(patches.map((patch) => [patch.matchId, patch]));
  return matches.map((match) => {
    const patch = byId.get(match.id);
    if (!patch) {
      return match;
    }
    return {
      ...match,
      fieldId: patch.fieldId !== undefined ? patch.fieldId : match.fieldId,
      scheduledAt: patch.scheduledAt !== undefined ? patch.scheduledAt : match.scheduledAt,
      homeApplicationId:
        patch.homeApplicationId !== undefined ? patch.homeApplicationId : match.homeApplicationId,
      awayApplicationId:
        patch.awayApplicationId !== undefined ? patch.awayApplicationId : match.awayApplicationId,
      homeExternalTeamId:
        patch.homeExternalTeamId !== undefined ? patch.homeExternalTeamId : match.homeExternalTeamId,
      awayExternalTeamId:
        patch.awayExternalTeamId !== undefined ? patch.awayExternalTeamId : match.awayExternalTeamId,
    };
  });
}

function conflictReasons(
  matches: readonly TournamentMatchRecord[],
  fields: readonly TournamentFieldRecord[],
  nowIso: string,
  minimumRestMinutes: number,
): string[] {
  const issues = detectConflicts({
    matches: matches.map((match) => matchRecordToConflictInput(match)),
    fields: fields.map((field) => ({ id: field.id, name: field.name })),
    nowIso,
    settings: { minimumRestMinutes },
  });
  return issues.filter((issue) => issue.severity === "critical").map((issue) => issue.title);
}

export function previewMoveMatch(input: {
  matches: readonly TournamentMatchRecord[];
  fields: readonly TournamentFieldRecord[];
  matchId: string;
  fieldId: string;
  scheduledAt: string;
  nowIso: string;
  minimumRestMinutes: number;
}): EmergencyPreview {
  const current = input.matches.find((match) => match.id === input.matchId);
  const frozen = frozenIds(input.matches);
  if (!current) {
    return { ok: false, reasons: ["Spiel nicht gefunden."], patches: [], frozenMatchIds: frozen };
  }
  if (frozen.includes(current.id)) {
    return { ok: false, reasons: ["Live, pausierte, beendete oder manuell fixierte Spiele bleiben unverändert."], patches: [], frozenMatchIds: frozen };
  }
  if (!input.fields.some((field) => field.id === input.fieldId)) {
    return { ok: false, reasons: ["Unbekanntes Spielfeld."], patches: [], frozenMatchIds: frozen };
  }
  const patches = [{ matchId: current.id, fieldId: input.fieldId, scheduledAt: input.scheduledAt }];
  const next = applyPatches(input.matches, patches);
  const reasons = conflictReasons(next, input.fields, input.nowIso, input.minimumRestMinutes);
  return { ok: reasons.length === 0, reasons, patches, frozenMatchIds: frozen };
}

export function previewSwapFields(input: {
  matches: readonly TournamentMatchRecord[];
  fields: readonly TournamentFieldRecord[];
  matchIdA: string;
  matchIdB: string;
  nowIso: string;
  minimumRestMinutes: number;
}): EmergencyPreview {
  const a = input.matches.find((match) => match.id === input.matchIdA);
  const b = input.matches.find((match) => match.id === input.matchIdB);
  const frozen = frozenIds(input.matches);
  if (!a || !b) {
    return { ok: false, reasons: ["Beide Spiele müssen existieren."], patches: [], frozenMatchIds: frozen };
  }
  if (frozen.includes(a.id) || frozen.includes(b.id)) {
    return { ok: false, reasons: ["Gesperrte Spiele können nicht getauscht werden."], patches: [], frozenMatchIds: frozen };
  }
  const patches = [
    { matchId: a.id, fieldId: b.fieldId },
    { matchId: b.id, fieldId: a.fieldId },
  ];
  const next = applyPatches(input.matches, patches);
  const reasons = conflictReasons(next, input.fields, input.nowIso, input.minimumRestMinutes);
  return { ok: reasons.length === 0, reasons, patches, frozenMatchIds: frozen };
}

export function previewTeamSubstitution(input: {
  matches: readonly TournamentMatchRecord[];
  fields: readonly TournamentFieldRecord[];
  fromParticipantId: string;
  toApplicationId: string | null;
  toExternalTeamId: string | null;
  nowIso: string;
  minimumRestMinutes: number;
}): EmergencyPreview {
  const frozen = frozenIds(input.matches);
  if (!input.fromParticipantId || (!input.toApplicationId && !input.toExternalTeamId)) {
    return { ok: false, reasons: ["Ersatz und bisherige Mannschaft müssen gesetzt sein."], patches: [], frozenMatchIds: frozen };
  }
  const patches: EmergencyMatchPatch[] = [];
  for (const match of input.matches) {
    const home = matchSideParticipantId(match, "home");
    const away = matchSideParticipantId(match, "away");
    const homeHit = home === input.fromParticipantId || home?.endsWith(input.fromParticipantId);
    const awayHit = away === input.fromParticipantId || away?.endsWith(input.fromParticipantId);
    if (!homeHit && !awayHit) {
      continue;
    }
    if (frozen.includes(match.id) || match.status === "completed") {
      continue;
    }
    patches.push({
      matchId: match.id,
      homeApplicationId: homeHit ? input.toApplicationId : match.homeApplicationId,
      homeExternalTeamId: homeHit ? input.toExternalTeamId : match.homeExternalTeamId ?? null,
      awayApplicationId: awayHit ? input.toApplicationId : match.awayApplicationId,
      awayExternalTeamId: awayHit ? input.toExternalTeamId : match.awayExternalTeamId ?? null,
    });
  }
  if (patches.length === 0) {
    return { ok: false, reasons: ["Keine offenen Spiele der Mannschaft gefunden."], patches: [], frozenMatchIds: frozen };
  }
  const next = applyPatches(input.matches, patches);
  const reasons = conflictReasons(next, input.fields, input.nowIso, input.minimumRestMinutes);
  return { ok: reasons.length === 0, reasons, patches, frozenMatchIds: frozen };
}

export function findFreeWindows(input: {
  matches: readonly TournamentMatchRecord[];
  fields: readonly TournamentFieldRecord[];
  durationMinutes: number;
  dayStartIso: string;
  dayEndIso: string;
}): Array<{ fieldId: string; startIso: string; endIso: string }> {
  const start = Date.parse(input.dayStartIso);
  const end = Date.parse(input.dayEndIso);
  const durationMs = input.durationMinutes * 60_000;
  const windows: Array<{ fieldId: string; startIso: string; endIso: string }> = [];
  for (const field of input.fields) {
    const busy = input.matches
      .filter((match) => match.fieldId === field.id && match.scheduledAt && match.status !== "cancelled")
      .map((match) => {
        const kickoff = Date.parse(match.scheduledAt!);
        return { start: kickoff, end: kickoff + match.durationMinutes * 60_000 };
      })
      .sort((a, b) => a.start - b.start);
    let cursor = start;
    for (const slot of busy) {
      if (slot.start - cursor >= durationMs) {
        windows.push({
          fieldId: field.id,
          startIso: new Date(cursor).toISOString(),
          endIso: new Date(slot.start).toISOString(),
        });
      }
      cursor = Math.max(cursor, slot.end);
    }
    if (end - cursor >= durationMs) {
      windows.push({
        fieldId: field.id,
        startIso: new Date(cursor).toISOString(),
        endIso: new Date(end).toISOString(),
      });
    }
  }
  return windows;
}

export function previewPartialOptimize(input: {
  format: OptimizerCompetitionFormat;
  matches: readonly TournamentMatchRecord[];
  fields: readonly TournamentFieldRecord[];
  selectedMatchIds: readonly string[];
  startIso: string;
  durationMinutes: number;
  breakMinutes: number;
  minimumRestMinutes: number;
  nowIso: string;
}): EmergencyPreview {
  const selected = new Set(input.selectedMatchIds);
  const frozen = frozenIds(input.matches);
  const movable = input.matches.filter((match) => selected.has(match.id));
  if (movable.length === 0) {
    return { ok: false, reasons: ["Bitte mindestens ein offenes Spiel wählen."], patches: [], frozenMatchIds: frozen };
  }
  if (movable.some((match) => frozen.includes(match.id))) {
    return { ok: false, reasons: ["Ausgewählte gesperrte Spiele können nicht optimiert werden."], patches: [], frozenMatchIds: frozen };
  }

  const locked = input.matches.map((match) =>
    selected.has(match.id) ? match : { ...match, manualOverride: true },
  );
  const preview = optimizeSchedule({
    format: input.format,
    matches: locked.map(mapRecordToOptimizerMatch),
    fields: input.fields.map((field) => ({ id: field.id, name: field.name, sortOrder: field.sortOrder })),
    settings: {
      startIso: input.startIso,
      durationMinutes: input.durationMinutes,
      breakMinutes: input.breakMinutes,
      minimumRestMinutes: input.minimumRestMinutes,
      maxMs: 250,
      maxIterations: 4000,
    },
    nowIso: input.nowIso,
    expectedMatchCount: locked.length,
  });
  const variant = preview.variants.find((row) => row.id === "minimal" && row.solvable)
    ?? preview.variants.find((row) => row.solvable);
  if (!variant) {
    return {
      ok: false,
      reasons: preview.unsolvableReasons.length ? preview.unsolvableReasons : ["Keine zulässige Teiloptimierung."],
      patches: [],
      frozenMatchIds: frozen,
    };
  }
  const patches = variant.assignments
    .filter((assignment) => selected.has(assignment.matchId))
    .map((assignment) => ({
      matchId: assignment.matchId,
      fieldId: assignment.fieldId,
      scheduledAt: assignment.scheduledAt,
    }));
  return { ok: true, reasons: [], patches, frozenMatchIds: frozen };
}

export function applyEmergencyPatches(
  matches: readonly TournamentMatchRecord[],
  patches: readonly EmergencyMatchPatch[],
): TournamentMatchRecord[] {
  return applyPatches(matches, patches);
}
