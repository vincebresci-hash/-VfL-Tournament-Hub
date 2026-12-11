/**
 * Local Champions League admin preview.
 * Pure: no database, no server actions, no persistence.
 * The public play_format text is not read and cannot select this mode.
 */

import {
  berlinWallTimeToIso,
  normalizeClock,
  wallTimeOnDate,
} from "@/lib/schedule/datetime";
import {
  buildLeagueKnockoutPlan,
  expectedLeagueMatchCount,
  validateLeaguePhaseConfig,
  type LeagueKnockoutCutoff,
} from "@/lib/schedule/league-phase";

export type { LeagueKnockoutCutoff };
import {
  buildTournamentPlanPreview,
  type PlanPreviewTimingInput,
  type TournamentPlanPreview,
} from "@/lib/schedule/plan-preview";
import { scheduleParticipantId } from "@/lib/schedule/admin";

export const ADMIN_COMPETITION_MODES = [
  "round-robin",
  "groups-knockout",
  "champions-league",
  "bambini",
] as const;

export type AdminCompetitionMode = (typeof ADMIN_COMPETITION_MODES)[number];

export const ADMIN_COMPETITION_MODE_LABELS: Record<AdminCompetitionMode, string> = {
  "round-robin": "Jeder gegen jeden",
  "groups-knockout": "Gruppenphase + K.-o.-Runde",
  "champions-league": "Champions League",
  bambini: "Bambini / Kinderfestival (ohne Wertung)",
};

/** Knockout skeleton used only to count matches. It is not scheduled or saved. */
const LEAGUE_KNOCKOUT_COUNT_OPTIONS = {
  includeThirdPlace: true,
  includePlacement5: false,
  includePlacement7: false,
} as const;

export type LeagueAdminParticipant = {
  applicationId: string | null;
  externalTeamId: string | null;
};

export type ChampionsLeagueAdminDescription = {
  participantCount: number;
  matchesPerTeam: number | null;
  knockoutCutoff: LeagueKnockoutCutoff;
  expectedLeagueMatchCount: number | null;
  expectedKnockoutMatchCount: number | null;
  ok: boolean;
  code: string | null;
  message: string | null;
};

export function savedCompetitionMode(groupCount: number): Exclude<AdminCompetitionMode, "champions-league"> {
  return groupCount > 0 ? "groups-knockout" : "round-robin";
}

export const PREVIEW_ONLY_SCHEDULE_LOCK_MESSAGE =
  "Vorschaumodus: Änderungen am gespeicherten Spielplan sind deaktiviert. Wähle den gespeicherten Modus, um Spiele zu bearbeiten oder zu löschen. Spielparameter und Spielfelder sind dabei ebenfalls gesperrt.";

/** Shown on the parameter card when started/result protection locks configuration. */
export const SCHEDULE_CONFIG_LOCKED_MESSAGE =
  "Dieses Turnier ist gesperrt: Es gibt bereits Ergebnisse, laufende oder K.-o.-Spiele oder es ist abgeschlossen. Spielparameter, Spielfelder und der gespeicherte Spielplan können nicht mehr verändert werden.";

/**
 * Classic saved-schedule operations (direct generate / classic preview apply)
 * stay available only for the legacy mode already stored on the tournament.
 * Champions League never uses „Direkt generieren“.
 * Bambini uses classic generate only after it is already the saved mode;
 * the first takeover is preview → apply (like Champions League).
 */
export function scheduleEditingEnabled(
  selected: AdminCompetitionMode,
  saved: AdminCompetitionMode,
) {
  return selected === saved && selected !== "champions-league";
}

/**
 * Draft modes that may open a plan preview even when they differ from the
 * currently saved competition format. The checked preview is what persists the
 * mode via „Spielplan übernehmen“.
 */
export function draftPreviewBypassesSavedMode(selected: AdminCompetitionMode) {
  return selected === "champions-league" || selected === "bambini";
}

/**
 * „Spielplan löschen“ is allowed for the currently saved mode — including
 * Champions League — when the draft selection matches the saved mode.
 * Started/result protection (C6-B) still hard-blocks via scheduleConfigLocked
 * and the server-side deleteTournamentScheduleAction policy.
 */
export function scheduleClearEnabled(
  selected: AdminCompetitionMode,
  saved: AdminCompetitionMode,
) {
  return selected === saved;
}

/**
 * Tournament-wide schedule parameters (match duration, breaks, rest, lunch,
 * field names) and the plan preview are a draft the admin configures for ANY
 * competition mode. They are only frozen by the real started/result protection,
 * never by a mode mismatch. This decouples the draft mode from the saved mode.
 */
export function scheduleParametersEditable(policyBlocked: boolean) {
  return !policyBlocked;
}

/** Stored competition format as persisted (null = legacy, mode inferred from groups). */
export type StoredCompetitionFormat =
  | "round-robin"
  | "groups-knockout"
  | "champions-league"
  | "bambini"
  | null;

/**
 * Concrete reason a Champions League draft cannot be applied yet, or null when
 * it can. Mirrors the authoritative server guards in
 * apply_champions_league_league_phase so the admin sees the real blocker instead
 * of a generic "matches not scheduled" message.
 *
 * Started/result protection (RESULTS_EXIST / LIVE / KO / COMPLETED) is reported
 * via policyBlocked; a resultless existing schedule is applicable with the
 * explicit replace confirmation and therefore NOT blocked here.
 */
export function championsLeagueApplyBlockReason(input: {
  storedFormat: StoredCompetitionFormat;
  groupCount: number;
  policyBlocked: boolean;
  policyReason?: string | null;
}): string | null {
  if (
    input.storedFormat === "round-robin" ||
    input.storedFormat === "groups-knockout" ||
    input.storedFormat === "bambini"
  ) {
    return `Dieses Turnier ist fest als „${ADMIN_COMPETITION_MODE_LABELS[input.storedFormat]}“ gespeichert. Ein gespeichertes Bestandsformat kann nicht als Champions League überschrieben werden.`;
  }
  if (input.groupCount > 1) {
    return "Champions League benötigt höchstens eine Gruppe. Bitte entferne zuerst die zusätzlichen Gruppen in der Gruppenverwaltung.";
  }
  if (input.policyBlocked) {
    return (
      input.policyReason ??
      "Der gespeicherte Spielplan darf in diesem Zustand nicht ersetzt werden."
    );
  }
  return null;
}

export function parseMatchesPerTeam(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function championsLeagueParticipantIds(participants: readonly LeagueAdminParticipant[]): string[] {
  const ids = new Set<string>();
  for (const participant of participants) {
    const hasApplication = Boolean(participant.applicationId);
    const hasExternal = Boolean(participant.externalTeamId);
    if (hasApplication === hasExternal) {
      continue;
    }
    const id = scheduleParticipantId(participant);
    if (id) {
      ids.add(id);
    }
  }
  return [...ids].sort((left, right) => left.localeCompare(right));
}

export function expectedLeagueKnockoutMatchCount(cutoff: LeagueKnockoutCutoff): number | null {
  const ranked = Array.from({ length: cutoff }, (_, index) => ({
    participantId: `rank-${index + 1}`,
    rank: index + 1,
  }));
  const plan = buildLeagueKnockoutPlan(
    { format: cutoff, ...LEAGUE_KNOCKOUT_COUNT_OPTIONS },
    ranked,
  );
  if (plan.error || plan.matches.length === 0) {
    return null;
  }
  return plan.matches.length;
}

export function describeChampionsLeagueConfig(input: {
  participantIds: readonly string[];
  matchesPerTeam: number | null;
  knockoutCutoff: LeagueKnockoutCutoff;
}): ChampionsLeagueAdminDescription {
  const participantIds = [...input.participantIds];
  if (input.matchesPerTeam == null) {
    return {
      participantCount: participantIds.length,
      matchesPerTeam: null,
      knockoutCutoff: input.knockoutCutoff,
      expectedLeagueMatchCount: null,
      expectedKnockoutMatchCount: null,
      ok: false,
      code: "INVALID_MATCHES_PER_TEAM",
      message: "Die Spiele pro Team müssen eine ganze Zahl sein.",
    };
  }

  const validated = validateLeaguePhaseConfig({
    teamIds: participantIds,
    matchesPerTeam: input.matchesPerTeam,
    knockoutCutoff: input.knockoutCutoff,
  });
  if (!validated.ok) {
    return {
      participantCount: participantIds.length,
      matchesPerTeam: input.matchesPerTeam,
      knockoutCutoff: input.knockoutCutoff,
      expectedLeagueMatchCount: null,
      expectedKnockoutMatchCount: null,
      ok: false,
      code: validated.code,
      message: validated.message,
    };
  }

  return {
    participantCount: participantIds.length,
    matchesPerTeam: validated.config.matchesPerTeam,
    knockoutCutoff: validated.config.knockoutCutoff,
    expectedLeagueMatchCount: expectedLeagueMatchCount(
      validated.config.teamIds.length,
      validated.config.matchesPerTeam,
    ),
    expectedKnockoutMatchCount: expectedLeagueKnockoutMatchCount(validated.config.knockoutCutoff),
    ok: true,
    code: null,
    message: null,
  };
}

export function savedTournamentPlanTiming(tournament: {
  date: string;
  startTime: string | null;
  matchDurationMinutes: number;
  breakMinutes: number;
  minimumRestMinutes: number;
  lunchBreakStart: string | null;
  lunchBreakEnd: string | null;
}): PlanPreviewTimingInput {
  const date = tournament.date.slice(0, 10);
  const startTime = normalizeClock(tournament.startTime, "09:00");
  const lunchStart = wallTimeOnDate(date, tournament.lunchBreakStart);
  const lunchEnd = wallTimeOnDate(date, tournament.lunchBreakEnd);
  return {
    startIso: berlinWallTimeToIso(date, startTime),
    durationMinutes: tournament.matchDurationMinutes,
    breakMinutes: tournament.breakMinutes,
    minimumRestMinutes: tournament.minimumRestMinutes,
    lunchStartIso: lunchStart ? lunchStart.toISOString() : null,
    lunchEndIso: lunchEnd ? lunchEnd.toISOString() : null,
  };
}

export function buildChampionsLeagueAdminPreview(input: {
  participants: readonly LeagueAdminParticipant[];
  matchesPerTeam: number | null;
  knockoutCutoff: LeagueKnockoutCutoff;
  fields: Array<{ id: string; name: string }>;
  timing: PlanPreviewTimingInput;
  restrictSameClub?: boolean;
  /** Stable club identity per participant key (null = no shared club). */
  clubByParticipantId?: Readonly<Record<string, string | null>>;
}): TournamentPlanPreview {
  const participantIds = championsLeagueParticipantIds(input.participants);
  const byId = new Map<string, LeagueAdminParticipant>();
  for (const participant of input.participants) {
    const id = scheduleParticipantId(participant);
    if (id && !byId.has(id)) {
      byId.set(id, participant);
    }
  }

  const restrictSameClub = input.restrictSameClub === true;
  const clubByParticipantId: Record<string, string | null> = {};
  if (restrictSameClub) {
    for (const id of participantIds) {
      clubByParticipantId[id] = input.clubByParticipantId?.[id] ?? null;
    }
  }

  return buildTournamentPlanPreview({
    mode: "champions-league",
    participants: participantIds.map((id) => {
      const participant = byId.get(id);
      return {
        applicationId: participant?.applicationId ?? null,
        externalTeamId: participant?.externalTeamId ?? null,
      };
    }),
    fields: input.fields.map((field) => ({ id: field.id, name: field.name })),
    timing: input.timing,
    championsLeague: {
      participantIds,
      matchesPerTeam: input.matchesPerTeam ?? Number.NaN,
      knockoutCutoff: input.knockoutCutoff,
      restrictSameClub,
      clubByParticipantId,
    },
  });
}
