/**
 * Release 7.1D — shared types for the rule-based conflict detector and the
 * Smart Assistant. No paid AI: everything is deterministic and pure.
 */

export type ConflictSeverity = "critical" | "warning" | "hint";

export const CONFLICT_SEVERITIES: readonly ConflictSeverity[] = [
  "critical",
  "warning",
  "hint",
];

export type ConflictKind =
  | "field_overlap"
  | "team_double_booked"
  | "live_missing_field"
  | "delay_over_threshold"
  | "rest_time_below_minimum"
  | "predicted_end_after_deadline"
  | "large_gap"
  | "unassigned_field_upcoming";

export type ConflictIssue = {
  /** Deterministic: `${kind}:${subject}` — stable across re-detection. */
  id: string;
  severity: ConflictSeverity;
  kind: ConflictKind;
  title: string;
  detail: string;
  matchIds: string[];
  fieldId: string | null;
  teamIds: string[];
};

/**
 * The ONLY actions the assistant may ever apply. `flag_for_admin` is purely
 * informational and is never applicable (no DB write).
 */
export type SolutionActionType =
  | "set_predicted_kickoffs"
  | "confirm_reschedule_scheduled"
  | "assign_field"
  | "flag_for_admin";

export const APPLICABLE_SOLUTION_ACTIONS: readonly SolutionActionType[] = [
  "set_predicted_kickoffs",
  "confirm_reschedule_scheduled",
  "assign_field",
];

export type SolutionChange = {
  matchId: string;
  /** Optimistic concurrency token at proposal time. */
  rowVersion: number;
  /** Current plan (never changes except for confirm_reschedule_scheduled). */
  fromScheduledAt: string | null;
  toScheduledAt: string | null;
  fromPredictedKickoffAt: string | null;
  toPredictedKickoffAt: string | null;
  fromFieldId: string | null;
  toFieldId: string | null;
};

export type ImpactEntryKind = "predicted_kickoff" | "scheduled_at" | "field";

/** One row of the impact preview: affected match with from → to. */
export type ImpactEntry = {
  matchId: string;
  kind: ImpactEntryKind;
  from: string | null;
  to: string | null;
};

export type SolutionImpactPreview = {
  /** Always the full list of matches this solution would touch. */
  affectedMatchIds: string[];
  entries: ImpactEntry[];
};

export type SolutionProposal = {
  /** Deterministic: `${issueId}::${action}`. */
  id: string;
  issueId: string;
  action: SolutionActionType;
  title: string;
  description: string;
  /** False for `flag_for_admin` (information only). */
  applicable: boolean;
  /** Hash of the concrete changes; apply must present the previewed value. */
  fingerprint: string;
  changes: SolutionChange[];
  impact: SolutionImpactPreview;
};

export type ConflictAnalysis = {
  issues: ConflictIssue[];
  proposals: SolutionProposal[];
};

/** Tunable, all optional (defaults applied by the detector). */
export type ConflictSettings = {
  /** Warning when a live/scheduled match is later than this (default 10). */
  delayThresholdMinutes?: number;
  /** Minimum rest between two matches of one team (0/undefined = no check). */
  minimumRestMinutes?: number | null;
  /** Warning when the predicted tournament end is past this ISO time. */
  softDeadlineIso?: string | null;
  /** Hint when a field idles longer than this between matches (default 45). */
  largeGapMinutes?: number;
  /** "Upcoming" window for unassigned-field hints (default 120 min). */
  upcomingWindowMinutes?: number;
};

export const DEFAULT_DELAY_THRESHOLD_MINUTES = 10;
export const DEFAULT_LARGE_GAP_MINUTES = 45;
export const DEFAULT_UPCOMING_WINDOW_MINUTES = 120;
