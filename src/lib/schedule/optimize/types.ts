/**
 * Release 7.1.2 Module C — optimizer types.
 * Preview only: no persistence, no paid AI.
 */

export const OPTIMIZER_VARIANTS = ["fairness", "compact", "minimal"] as const;
export type OptimizerVariantId = (typeof OPTIMIZER_VARIANTS)[number];

export type OptimizerCompetitionFormat =
  | "round-robin"
  | "groups-knockout"
  | "champions-league"
  | "bambini"
  | null;

export type OptimizerMatch = {
  id: string;
  groupId: string | null;
  fieldId: string | null;
  homeId: string | null;
  awayId: string | null;
  scheduledAt: string | null;
  durationMinutes: number;
  status: "scheduled" | "live" | "completed" | "cancelled";
  phase: "group" | "knockout";
  round: string | null;
  sortOrder: number;
  pausedAt?: string | null;
  manualOverride?: boolean;
  homeIsHome?: boolean;
};

export type OptimizerField = {
  id: string;
  name: string;
  sortOrder: number;
};

export type OptimizerSettings = {
  startIso: string;
  durationMinutes: number;
  breakMinutes: number;
  minimumRestMinutes: number;
  lunchStartIso?: string | null;
  lunchEndIso?: string | null;
  preferredRestMinutes?: number;
  maxIterations?: number;
  maxMs?: number;
};

export type OptimizerInput = {
  format: OptimizerCompetitionFormat;
  matches: OptimizerMatch[];
  fields: OptimizerField[];
  settings: OptimizerSettings;
  nowIso: string;
  expectedMatchCount?: number | null;
  expectedLeagueMatchCount?: number | null;
  dual3v3?: boolean;
};

export type OptimizerAssignment = {
  matchId: string;
  fieldId: string | null;
  scheduledAt: string | null;
  homeId: string | null;
  awayId: string | null;
};

export type OptimizerConflictSummary = {
  criticalCount: number;
  warningCount: number;
  restHardViolations: number;
  messages: string[];
};

export type OptimizerTeamRest = {
  teamId: string;
  restsMinutes: number[];
  minRestMinutes: number | null;
  stayMinutes: number | null;
};

export type OptimizerChangedMatch = {
  matchId: string;
  homeId: string | null;
  awayId: string | null;
  fromFieldId: string | null;
  toFieldId: string | null;
  fromScheduledAt: string | null;
  toScheduledAt: string | null;
  homeAwaySwapped: boolean;
};

export type OptimizerSoftMetrics = {
  restVariance: number;
  meanRestMinutes: number;
  meanWaitMinutes: number;
  fieldLoadSpread: number;
  fieldChangeCount: number;
  homeAwayImbalance: number;
  staySpreadMinutes: number;
  endIso: string | null;
  changeCount: number;
};

export type OptimizerVariantResult = {
  id: OptimizerVariantId;
  label: string;
  solvable: boolean;
  assignments: OptimizerAssignment[];
  changedMatches: OptimizerChangedMatch[];
  teamRests: OptimizerTeamRest[];
  metrics: OptimizerSoftMetrics;
  conflictsBefore: OptimizerConflictSummary;
  conflictsAfter: OptimizerConflictSummary;
  rationale: string[];
  unsolvableReasons: string[];
};

export type OptimizerPreview = {
  format: OptimizerCompetitionFormat;
  frozenMatchIds: string[];
  original: OptimizerAssignment[];
  conflictsBefore: OptimizerConflictSummary;
  variants: OptimizerVariantResult[];
  solvable: boolean;
  unsolvableReasons: string[];
  iterations: number;
  elapsedMs: number;
};
