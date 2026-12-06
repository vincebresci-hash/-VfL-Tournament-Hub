import {
  activeMatchOnField,
  nextStartableMatchForField,
} from "@/lib/control/next-startable-match";
import type { TournamentMatchRecord } from "@/types/schedule";

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function match(
  partial: Partial<TournamentMatchRecord> & Pick<TournamentMatchRecord, "id" | "status">,
): TournamentMatchRecord {
  return {
    tournamentId: "t1",
    groupId: null,
    fieldId: "f1",
    homeApplicationId: "a",
    awayApplicationId: "b",
    homeExternalTeamId: null,
    awayExternalTeamId: null,
    homeScore: null,
    awayScore: null,
    scheduledAt: "2026-07-04T09:00:00.000Z",
    durationMinutes: 15,
    phase: "group",
    sortOrder: 0,
    round: null,
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
    decidedBy: "regular",
    homePenalties: null,
    awayPenalties: null,
    externalSource: null,
    externalId: null,
    manualOverride: false,
    ...partial,
  };
}

export function runNextStartableMatchChecks() {
  const done = match({
    id: "m1",
    status: "completed",
    scheduledAt: "2026-07-04T07:00:00.000Z",
    homeScore: 1,
    awayScore: 0,
  });
  const openA = match({
    id: "m2",
    status: "scheduled",
    scheduledAt: "2026-07-04T07:40:00.000Z",
  });
  const openB = match({
    id: "m3",
    status: "scheduled",
    scheduledAt: "2026-07-04T08:00:00.000Z",
  });
  const live = match({
    id: "m-live",
    status: "live",
    scheduledAt: "2026-07-04T07:20:00.000Z",
    pausedAt: null,
  });
  const paused = match({
    id: "m-pause",
    status: "live",
    scheduledAt: "2026-07-04T07:20:00.000Z",
    pausedAt: "2026-07-04T07:30:00.000Z",
  });
  const koOpen = match({
    id: "ko1",
    status: "scheduled",
    phase: "knockout",
    scheduledAt: "2026-07-04T10:00:00.000Z",
    homeApplicationId: null,
    awayApplicationId: null,
    homeSeed: 1,
    awaySeed: 2,
  });

  const nextIdle = nextStartableMatchForField([done, openA, openB], "f1");
  assert(nextIdle?.match.id === "m2", "next chronological after completed");
  assert(nextIdle?.startable === true, "startable when field free + participants set");

  const nextBusy = nextStartableMatchForField([live, openA], "f1");
  assert(nextBusy?.match.id === "m2", "still proposes next while busy");
  assert(nextBusy?.startable === false, "not startable while live");
  assert(nextBusy?.blockReason === "field_busy", "field_busy reason");

  const nextPausedBusy = nextStartableMatchForField([paused, openA], "f1");
  assert(nextPausedBusy?.blockReason === "field_busy", "paused counts as active");

  assert(activeMatchOnField([paused, openA], "f1")?.id === "m-pause", "active includes paused");

  const nextKo = nextStartableMatchForField([koOpen], "f1");
  assert(nextKo?.startable === false, "KO placeholders not startable");
  assert(nextKo?.blockReason === "participants_open", "participants_open");

  const otherField = nextStartableMatchForField(
    [live, match({ id: "x", status: "scheduled", fieldId: "f2", scheduledAt: "2026-07-04T09:40:00.000Z" })],
    "f2",
  );
  assert(otherField?.startable === true, "parallel fields independent");

  // No auto-start by schedule: a past scheduled time is still only "startable", never auto-live.
  const overdue = match({
    id: "late",
    status: "scheduled",
    scheduledAt: "2026-07-04T06:00:00.000Z",
  });
  assert(
    nextStartableMatchForField([overdue], "f1")?.startable === true,
    "overdue remains startable until confirmed",
  );
}
