/**
 * Central next-startable match selection per field.
 * Shared by Control HQ, results Schnellsteuerung, and helper boards.
 * No auto-start by clock — only proposes the next ready match.
 */

import type { TournamentMatchRecord } from "@/types/schedule";

export type StartBlockReason =
  | "field_busy"
  | "participants_open"
  | "not_scheduled"
  | "no_field"
  | "cancelled"
  | "completed";

export type StartableMatchInfo = {
  match: TournamentMatchRecord;
  /** True when Admin/Helper may start this match now. */
  startable: boolean;
  /** Why the chronologically next candidate cannot start (if any). */
  blockReason: StartBlockReason | null;
  blockMessage: string | null;
};

function matchSortAsc(a: TournamentMatchRecord, b: TournamentMatchRecord) {
  const aKey = a.scheduledAt ?? `9999-${String(a.sortOrder).padStart(4, "0")}`;
  const bKey = b.scheduledAt ?? `9999-${String(b.sortOrder).padStart(4, "0")}`;
  return aKey.localeCompare(bKey) || a.sortOrder - b.sortOrder;
}

function hasBothParticipants(match: TournamentMatchRecord): boolean {
  const home =
    match.homeApplicationId != null ||
    match.homeExternalTeamId != null ||
    (typeof match.homeSeed === "number" && Number.isFinite(match.homeSeed));
  const away =
    match.awayApplicationId != null ||
    match.awayExternalTeamId != null ||
    (typeof match.awaySeed === "number" && Number.isFinite(match.awaySeed));
  // Seeds alone are placeholders until filled — KO placeholders are not startable.
  const homeReady = match.homeApplicationId != null || match.homeExternalTeamId != null;
  const awayReady = match.awayApplicationId != null || match.awayExternalTeamId != null;
  void home;
  void away;
  return homeReady && awayReady;
}

export function blockReasonMessage(reason: StartBlockReason): string {
  switch (reason) {
    case "field_busy":
      return "Auf diesem Feld läuft bereits ein Spiel (inkl. Pause).";
    case "participants_open":
      return "Teilnehmer noch nicht feststehend — Spiel nicht startbereit.";
    case "not_scheduled":
      return "Spiel ist nicht im Status geplant.";
    case "no_field":
      return "Kein Spielfeld zugewiesen.";
    case "cancelled":
      return "Spiel ist abgesagt.";
    case "completed":
      return "Spiel ist bereits beendet.";
    default:
      return "Spiel nicht startbereit.";
  }
}

/**
 * Active = status live (running or paused). Max one per field.
 */
export function activeMatchOnField(
  matches: readonly TournamentMatchRecord[],
  fieldId: string | null,
): TournamentMatchRecord | null {
  const live = matches
    .filter((match) => match.fieldId === fieldId && match.status === "live")
    .sort(matchSortAsc);
  return live[0] ?? null;
}

/**
 * Next chronological scheduled match on a field, with startability.
 * Skips completed/cancelled. Does not auto-start.
 */
export function nextStartableMatchForField(
  matches: readonly TournamentMatchRecord[],
  fieldId: string | null,
): StartableMatchInfo | null {
  const onField = matches.filter((match) => match.fieldId === fieldId);
  const active = activeMatchOnField(onField, fieldId);
  const scheduled = onField
    .filter((match) => match.status === "scheduled")
    .sort(matchSortAsc);

  const candidate = scheduled[0];
  if (!candidate) return null;

  if (active) {
    return {
      match: candidate,
      startable: false,
      blockReason: "field_busy",
      blockMessage: blockReasonMessage("field_busy"),
    };
  }

  if (!hasBothParticipants(candidate)) {
    return {
      match: candidate,
      startable: false,
      blockReason: "participants_open",
      blockMessage: blockReasonMessage("participants_open"),
    };
  }

  return {
    match: candidate,
    startable: true,
    blockReason: null,
    blockMessage: null,
  };
}

/**
 * Map of fieldId → next startable info (null field key = "none").
 */
export function nextStartableByField(
  matches: readonly TournamentMatchRecord[],
  fieldIds: readonly (string | null)[],
): Map<string, StartableMatchInfo | null> {
  const map = new Map<string, StartableMatchInfo | null>();
  for (const fieldId of fieldIds) {
    const key = fieldId ?? "none";
    map.set(key, nextStartableMatchForField(matches, fieldId));
  }
  return map;
}
