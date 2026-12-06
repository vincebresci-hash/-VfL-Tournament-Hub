export const MATCH_STATUSES = [
  "scheduled",
  "live",
  "completed",
  "cancelled",
] as const;

export type MatchStatus = (typeof MATCH_STATUSES)[number];

export const MATCH_PHASES = ["group", "knockout"] as const;

export type MatchPhase = (typeof MATCH_PHASES)[number];

export const KNOCKOUT_ROUNDS = [
  "round-of-16",
  "quarterfinal",
  "semifinal",
  "third-place",
  "final",
  "placement-5",
  "placement-7",
] as const;

export type KnockoutRound = (typeof KNOCKOUT_ROUNDS)[number];

export const KNOCKOUT_SLOTS = ["home", "away"] as const;

export type KnockoutSlot = (typeof KNOCKOUT_SLOTS)[number];

export const DECIDED_BY = ["regular", "penalties"] as const;

export type DecidedBy = (typeof DECIDED_BY)[number];

export const TOURNAMENT_STAGE_STATUSES = [
  "preparation",
  "groups-created",
  "schedule-created",
  "live",
  "completed",
] as const;

export type TournamentStageStatus = (typeof TOURNAMENT_STAGE_STATUSES)[number];

export const tournamentStageStatusLabel: Record<TournamentStageStatus, string> = {
  preparation: "Turnier Vorbereitung",
  "groups-created": "Gruppen erstellt",
  "schedule-created": "Spielplan erstellt",
  live: "Turnier läuft",
  completed: "Abgeschlossen",
};

export type TournamentGroupRecord = {
  id: string;
  tournamentId: string;
  name: string;
  sortOrder: number;
  externalSource?: string | null;
  externalId?: string | null;
  manualOverride?: boolean;
};

export type TournamentFieldRecord = {
  id: string;
  tournamentId: string;
  name: string;
  sortOrder: number;
  externalSource?: string | null;
  externalId?: string | null;
  manualOverride?: boolean;
};

export type TournamentMatchRecord = {
  id: string;
  tournamentId: string;
  groupId: string | null;
  fieldId: string | null;
  homeApplicationId: string | null;
  awayApplicationId: string | null;
  homeExternalTeamId?: string | null;
  awayExternalTeamId?: string | null;
  scheduledAt: string | null;
  durationMinutes: number;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
  phase: MatchPhase;
  sortOrder: number;
  round: KnockoutRound | null;
  /** CL Release 6.1 §E: first-round knockout seed placeholders (league rank). */
  homeSeed?: number | null;
  awaySeed?: number | null;
  nextMatchId: string | null;
  nextMatchSlot: KnockoutSlot | null;
  loserNextMatchId: string | null;
  loserNextMatchSlot: KnockoutSlot | null;
  decidedBy: DecidedBy;
  homePenalties: number | null;
  awayPenalties: number | null;
  externalSource?: string | null;
  externalId?: string | null;
  manualOverride?: boolean;
  /**
   * Release 7.1B — interim live fields. Optional so legacy fixtures/readers
   * keep compiling. Interim scores are display-only: standings, bracket
   * advancement and exports use homeScore/awayScore of completed matches.
   */
  liveHomeScore?: number | null;
  liveAwayScore?: number | null;
  liveHomePenalties?: number | null;
  liveAwayPenalties?: number | null;
  actualStartedAt?: string | null;
  actualEndedAt?: string | null;
  pausedAt?: string | null;
  pauseTotalSeconds?: number;
  predictedKickoffAt?: string | null;
  /** Optimistic-concurrency token for live control mutations (default 1). */
  rowVersion?: number;
};

export type TournamentScheduleSettings = {
  matchDurationMinutes: number;
  breakMinutes: number;
  minimumRestMinutes: number;
  lunchBreakStart: string | null;
  lunchBreakEnd: string | null;
};

export type PublicRosterEntry = {
  applicationId: string;
  /** Presentation-only label; original club/team data remains unchanged. */
  displayName?: string;
  clubName: string;
  teamName: string;
  ageGroup: string | null;
  birthYear: number | null;
  groupId: string | null;
  groupName: string | null;
  groupSortOrder: number | null;
  source?: "hub" | "application" | "mein-turnierplan" | "manual";
  externalTeamId?: string | null;
  logoUrl?: string | null;
};

export type StandingRow = {
  applicationId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  rank: number;
};
