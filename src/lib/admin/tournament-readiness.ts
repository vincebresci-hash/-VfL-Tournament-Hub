/**
 * Release 7.1.2 Module B — pure tournament readiness evaluator.
 *
 * Read-only. No I/O, no clock access (`nowIso` is an explicit input).
 * Unknown is never treated as passed. N/A checks are excluded from the
 * percent. Critical errors always surface as `blocked`, even when the
 * percent is high. No invented status codes.
 */

import {
  detectConflicts,
  type ConflictMatchInput,
} from "@/lib/control/conflicts/detect-conflicts";
import type { MatchStatus } from "@/types/schedule";

export const READINESS_CHECK_STATUSES = [
  "ready",
  "attention",
  "blocked",
  "unknown",
  "na",
] as const;

export type ReadinessCheckStatus = (typeof READINESS_CHECK_STATUSES)[number];

export const READINESS_OVERALL_STATUSES = [
  "ready",
  "attention",
  "blocked",
  "unknown",
] as const;

export type ReadinessOverallStatus = (typeof READINESS_OVERALL_STATUSES)[number];

export const READINESS_CHECK_IDS = [
  "capacity",
  "payment",
  "schedule_exists",
  "schedule_published",
  "field_time",
  "conflicts",
  "public_live",
  "helpers",
  "qr",
  "info_sent",
] as const;

export type ReadinessCheckId = (typeof READINESS_CHECK_IDS)[number];

export const READINESS_STATUS_LABELS: Record<
  ReadinessCheckStatus,
  string
> = {
  ready: "Bereit",
  attention: "Handlungsbedarf",
  blocked: "Kritischer Fehler",
  unknown: "Nicht geprüft",
  na: "Nicht zutreffend",
};

export type ReadinessIssue = {
  id: string;
  checkId: ReadinessCheckId;
  status: Exclude<ReadinessCheckStatus, "ready" | "na">;
  message: string;
  href: string;
  hrefLabel: string;
};

export type ReadinessCheckResult = {
  id: ReadinessCheckId;
  label: string;
  status: ReadinessCheckStatus;
  detail: string;
  href: string;
  hrefLabel: string;
};

export type TournamentReadinessResult = {
  tournamentId: string;
  overall: ReadinessOverallStatus;
  overallLabel: string;
  /** 0–100, or null when not calculable. Unknown checks count as not passed. */
  percent: number | null;
  checks: ReadinessCheckResult[];
  issues: ReadinessIssue[];
};

export type ReadinessLoadState = "ok" | "missing";

export type ReadinessMatchInput = {
  id: string;
  status: MatchStatus;
  fieldId: string | null;
  scheduledAt: string | null;
  durationMinutes: number;
  homeApplicationId: string | null;
  awayApplicationId: string | null;
  homeExternalTeamId: string | null;
  awayExternalTeamId: string | null;
  actualStartedAt: string | null;
  actualEndedAt: string | null;
  pausedAt: string | null;
  pauseTotalSeconds: number | null;
  predictedKickoffAt: string | null;
  sortOrder: number;
  rowVersion: number | null;
};

export type ReadinessFieldInput = {
  id: string;
  name: string;
};

export type ReadinessPaymentInput = {
  applicationId: string;
  paymentStatus: string | null;
};

export type ReadinessHelperTokenInput = {
  expiresAt: string;
  revokedAt: string | null;
  fieldIds: string[];
};

export type ReadinessCommunicationInput = {
  type: string;
  status: string;
  sentAt: string | null;
  sentCount: number;
};

export type TournamentReadinessInput = {
  tournamentId: string;
  slug: string;
  status: string;
  date: string;
  archivedAt: string | null;
  maxTeams: number | null;
  entryFee: string | null;
  livePublishedAt: string | null;
  minimumRestMinutes: number | null;
  todayIso: string;
  nowIso: string;
  confirmedTeams: number | null;
  confirmedTeamsState: ReadinessLoadState;
  confirmedExternalWithoutApplication: number;
  acceptedPayments: ReadinessPaymentInput[] | null;
  paymentsState: ReadinessLoadState;
  matches: ReadinessMatchInput[] | null;
  matchesState: ReadinessLoadState;
  fields: ReadinessFieldInput[] | null;
  fieldsState: ReadinessLoadState;
  helpers: ReadinessHelperTokenInput[] | null;
  helpersState: ReadinessLoadState;
  communications: ReadinessCommunicationInput[] | null;
  communicationsState: ReadinessLoadState;
};

const CHECK_LABELS: Record<ReadinessCheckId, string> = {
  capacity: "Bestätigte Teams und Kapazität",
  payment: "Zahlungsstatus Startgeld",
  schedule_exists: "Spielplan vorhanden",
  schedule_published: "Spielplan veröffentlicht",
  field_time: "Feld- und Zeitbelegung",
  conflicts: "Spielplankonflikte",
  public_live: "Öffentliche Live-Ansicht",
  helpers: "Gültige Helferzugänge",
  qr: "QR-Code verfügbar",
  info_sent: "Turnierinfo versendet",
};

function hrefs(tournamentId: string, slug: string) {
  return {
    applications: {
      href: `/admin/bewerbungen?turnier=${encodeURIComponent(slug)}`,
      hrefLabel: "Bewerbungen",
    },
    payments: {
      href: "/admin/zahlungen",
      hrefLabel: "Zahlungen",
    },
    schedule: {
      href: `/admin/turniere/${tournamentId}/spielplan`,
      hrefLabel: "Spielplan",
    },
    publicSchedule: {
      href: `/turniere/${slug}`,
      hrefLabel: "Öffentliche Turnierseite",
    },
    control: {
      href: `/admin/turniere/${tournamentId}/steuerung`,
      hrefLabel: "Steuerung",
    },
    live: {
      href: `/live/${tournamentId}`,
      hrefLabel: "Live-Ansicht",
    },
    helpers: {
      href: `/admin/turniere/${tournamentId}/steuerung#helfer-zugaenge`,
      hrefLabel: "Helferzugänge",
    },
    qr: {
      href: `/live/${tournamentId}/qr`,
      hrefLabel: "QR-Code",
    },
    communications: {
      href: `/admin/kommunikation`,
      hrefLabel: "Kommunikation",
    },
    edit: {
      href: `/admin/turniere/${tournamentId}/bearbeiten`,
      hrefLabel: "Turnier bearbeiten",
    },
  };
}

function isClosedTournament(input: TournamentReadinessInput): boolean {
  return input.status === "completed" || Boolean(input.archivedAt);
}

function hasEntryFee(entryFee: string | null): boolean {
  if (entryFee == null) return false;
  const trimmed = entryFee.trim();
  if (!trimmed) return false;
  const numeric = trimmed.replace(/[^\d,.-]/g, "").replace(",", ".");
  if (numeric === "" || numeric === "-" || Number(numeric) === 0) return false;
  return true;
}

function paymentSettled(status: string | null): boolean {
  return status === "paid" || status === "waived" || status === "not_required";
}

function isValidHelper(token: ReadinessHelperTokenInput, nowIso: string): boolean {
  if (token.revokedAt) return false;
  const expires = Date.parse(token.expiresAt);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(expires) || !Number.isFinite(now)) return false;
  return expires > now;
}

function check(
  id: ReadinessCheckId,
  status: ReadinessCheckStatus,
  detail: string,
  link: { href: string; hrefLabel: string },
): ReadinessCheckResult {
  return {
    id,
    label: CHECK_LABELS[id],
    status,
    detail,
    href: link.href,
    hrefLabel: link.hrefLabel,
  };
}

function evaluateCapacity(input: TournamentReadinessInput): ReadinessCheckResult {
  const link = hrefs(input.tournamentId, input.slug).applications;
  if (input.confirmedTeamsState !== "ok" || input.confirmedTeams == null) {
    return check("capacity", "unknown", "Teamstand konnte nicht geladen werden.", link);
  }
  if (input.confirmedTeams <= 0) {
    return check("capacity", "blocked", "Keine bestätigten Teams.", link);
  }
  if (input.maxTeams != null && input.maxTeams >= 0 && input.confirmedTeams > input.maxTeams) {
    return check(
      "capacity",
      "blocked",
      `Überkapazität: ${input.confirmedTeams} bestätigt bei Maximum ${input.maxTeams}.`,
      hrefs(input.tournamentId, input.slug).edit,
    );
  }
  if (input.maxTeams != null && input.maxTeams >= 0 && input.confirmedTeams < input.maxTeams) {
    return check(
      "capacity",
      "attention",
      `${input.confirmedTeams} / ${input.maxTeams} bestätigt — noch freie Plätze.`,
      link,
    );
  }
  const cap =
    input.maxTeams != null && input.maxTeams >= 0
      ? `${input.confirmedTeams} / ${input.maxTeams} bestätigt.`
      : `${input.confirmedTeams} bestätigt.`;
  return check("capacity", "ready", cap, link);
}

function evaluatePayment(input: TournamentReadinessInput): ReadinessCheckResult {
  const link = hrefs(input.tournamentId, input.slug).payments;
  if (!hasEntryFee(input.entryFee)) {
    return check("payment", "na", "Kein Startgeld hinterlegt.", link);
  }
  if (input.paymentsState !== "ok" || input.acceptedPayments == null) {
    return check("payment", "unknown", "Zahlungsstatus konnte nicht geladen werden.", link);
  }
  if (input.confirmedExternalWithoutApplication > 0) {
    return check(
      "payment",
      "unknown",
      "Bestätigte externe Teams ohne Zahlungsnachweis — Status nicht zuverlässig prüfbar.",
      link,
    );
  }
  if (input.acceptedPayments.length === 0) {
    if ((input.confirmedTeams ?? 0) > 0) {
      return check(
        "payment",
        "unknown",
        "Bestätigte Teams vorhanden, aber keine Zahlungszeilen gefunden.",
        link,
      );
    }
    return check("payment", "unknown", "Keine akzeptierten Bewerbungen zum Prüfen.", link);
  }
  const pending = input.acceptedPayments.filter(
    (row) => !paymentSettled(row.paymentStatus),
  );
  const missing = input.acceptedPayments.filter((row) => row.paymentStatus == null);
  if (missing.length > 0) {
    return check(
      "payment",
      "unknown",
      `${missing.length} Zahlung(en) ohne Status — nicht als bezahlt gewertet.`,
      link,
    );
  }
  if (pending.length > 0) {
    return check(
      "payment",
      "attention",
      `${pending.length} bestätigte Team(s) mit offenem Startgeld.`,
      link,
    );
  }
  return check(
    "payment",
    "ready",
    `${input.acceptedPayments.length} akzeptierte Bewerbung(en) bezahlt, erlassen oder ohne Gebühr.`,
    link,
  );
}

function evaluateScheduleExists(input: TournamentReadinessInput): ReadinessCheckResult {
  const link = hrefs(input.tournamentId, input.slug).schedule;
  if (input.matchesState !== "ok" || input.matches == null) {
    return check("schedule_exists", "unknown", "Spielplan konnte nicht geladen werden.", link);
  }
  if (input.matches.length === 0) {
    return check("schedule_exists", "blocked", "Kein Spielplan vorhanden.", link);
  }
  return check(
    "schedule_exists",
    "ready",
    `${input.matches.length} Spiel(e) im Plan.`,
    link,
  );
}

function evaluateSchedulePublished(input: TournamentReadinessInput): ReadinessCheckResult {
  const link = hrefs(input.tournamentId, input.slug).publicSchedule;
  if (input.matchesState !== "ok" || input.matches == null) {
    return check(
      "schedule_published",
      "unknown",
      "Veröffentlichungsstand des Spielplans nicht prüfbar.",
      link,
    );
  }
  if (input.matches.length === 0) {
    return check(
      "schedule_published",
      "blocked",
      "Öffentliche Seite zeigt: Der Spielplan wird noch veröffentlicht.",
      link,
    );
  }
  return check(
    "schedule_published",
    "ready",
    "Spielplan liegt vor und ist auf der öffentlichen Turnierseite sichtbar.",
    link,
  );
}

function evaluateFieldTime(input: TournamentReadinessInput): ReadinessCheckResult {
  const link = hrefs(input.tournamentId, input.slug).control;
  if (input.matchesState !== "ok" || input.matches == null) {
    return check("field_time", "unknown", "Belegung konnte nicht geladen werden.", link);
  }
  if (input.matches.length === 0) {
    return check("field_time", "na", "Kein Spielplan — Belegung nicht zutreffend.", link);
  }
  const missingField = input.matches.filter((match) => !match.fieldId).length;
  const missingTime = input.matches.filter((match) => !match.scheduledAt).length;
  if (missingField > 0 || missingTime > 0) {
    const parts: string[] = [];
    if (missingField > 0) parts.push(`${missingField} ohne Feld`);
    if (missingTime > 0) parts.push(`${missingTime} ohne Uhrzeit`);
    return check("field_time", "blocked", `Unvollständige Belegung: ${parts.join(", ")}.`, link);
  }
  if (input.fieldsState !== "ok" || input.fields == null) {
    return check("field_time", "unknown", "Felder konnten nicht geladen werden.", link);
  }
  if (input.fields.length === 0) {
    return check("field_time", "blocked", "Keine Spielfelder angelegt.", link);
  }
  return check(
    "field_time",
    "ready",
    "Alle Spiele haben Feld und Uhrzeit.",
    link,
  );
}

function toConflictMatch(match: ReadinessMatchInput): ConflictMatchInput {
  return {
    id: match.id,
    scheduledAt: match.scheduledAt,
    durationMinutes: match.durationMinutes,
    status: match.status,
    actualStartedAt: match.actualStartedAt,
    actualEndedAt: match.actualEndedAt,
    pausedAt: match.pausedAt,
    pauseTotalSeconds: match.pauseTotalSeconds ?? 0,
    fieldId: match.fieldId,
    predictedKickoffAt: match.predictedKickoffAt,
    sortOrder: match.sortOrder,
    rowVersion: match.rowVersion ?? 1,
    homeTeamId: match.homeApplicationId ?? match.homeExternalTeamId,
    awayTeamId: match.awayApplicationId ?? match.awayExternalTeamId,
  };
}

function evaluateConflicts(input: TournamentReadinessInput): ReadinessCheckResult {
  const link = hrefs(input.tournamentId, input.slug).control;
  if (input.matchesState !== "ok" || input.matches == null) {
    return check("conflicts", "unknown", "Konflikte nicht prüfbar — Spiele fehlen.", link);
  }
  if (input.fieldsState !== "ok" || input.fields == null) {
    return check("conflicts", "unknown", "Konflikte nicht prüfbar — Felder fehlen.", link);
  }
  if (input.matches.length === 0) {
    return check("conflicts", "na", "Kein Spielplan — Konflikte nicht zutreffend.", link);
  }
  const issues = detectConflicts({
    matches: input.matches.map(toConflictMatch),
    fields: input.fields,
    nowIso: input.nowIso,
    settings: {
      minimumRestMinutes: input.minimumRestMinutes ?? undefined,
    },
  });
  const critical = issues.filter((issue) => issue.severity === "critical");
  if (critical.length > 0) {
    return check(
      "conflicts",
      "blocked",
      `${critical.length} kritischer Konflikt: ${critical[0]?.title ?? "Konflikt"}.`,
      link,
    );
  }
  const warnings = issues.filter((issue) => issue.severity === "warning");
  if (warnings.length > 0) {
    return check(
      "conflicts",
      "attention",
      `${warnings.length} Warnung(en) im Spielplan.`,
      link,
    );
  }
  return check("conflicts", "ready", "Keine kritischen Spielplankonflikte.", link);
}

function evaluatePublicLive(input: TournamentReadinessInput): ReadinessCheckResult {
  const link = hrefs(input.tournamentId, input.slug).control;
  if (isClosedTournament(input)) {
    return check("public_live", "na", "Turnier abgeschlossen oder archiviert.", link);
  }
  if (input.livePublishedAt) {
    return check(
      "public_live",
      "ready",
      "Öffentliche Live-Ansicht ist freigeschaltet.",
      hrefs(input.tournamentId, input.slug).live,
    );
  }
  if (input.date <= input.todayIso) {
    return check(
      "public_live",
      "blocked",
      "Live-Ansicht am Turniertag nicht veröffentlicht.",
      link,
    );
  }
  return check(
    "public_live",
    "attention",
    "Öffentliche Live-Ansicht noch nicht veröffentlicht.",
    link,
  );
}

function evaluateHelpers(input: TournamentReadinessInput): ReadinessCheckResult {
  const link = hrefs(input.tournamentId, input.slug).helpers;
  if (isClosedTournament(input)) {
    return check("helpers", "na", "Turnier abgeschlossen oder archiviert.", link);
  }
  if (input.helpersState !== "ok" || input.helpers == null) {
    return check(
      "helpers",
      "unknown",
      "Helferzugänge konnten nicht geladen werden — nicht als gültig gewertet.",
      link,
    );
  }
  const valid = input.helpers.filter((token) => isValidHelper(token, input.nowIso));
  if (valid.length === 0) {
    return check("helpers", "attention", "Kein gültiger Helferzugang vorhanden.", link);
  }
  if (input.fieldsState === "ok" && input.fields && input.fields.length > 0) {
    const covered = new Set(valid.flatMap((token) => token.fieldIds));
    const uncovered = input.fields.filter((field) => !covered.has(field.id));
    if (uncovered.length > 0) {
      return check(
        "helpers",
        "attention",
        `${uncovered.length} Feld(er) ohne gültigen Helferzugang.`,
        link,
      );
    }
  }
  return check(
    "helpers",
    "ready",
    `${valid.length} gültige(r) Helferzugang(e).`,
    link,
  );
}

function evaluateQr(input: TournamentReadinessInput): ReadinessCheckResult {
  const qrLink = hrefs(input.tournamentId, input.slug).qr;
  const liveLink = hrefs(input.tournamentId, input.slug).control;
  if (isClosedTournament(input)) {
    return check("qr", "na", "Turnier abgeschlossen oder archiviert.", qrLink);
  }
  const publicQr = Boolean(input.livePublishedAt);
  if (!publicQr) {
    return check(
      "qr",
      "attention",
      "Öffentlicher QR-Code erst nach Live-Freigabe verfügbar.",
      liveLink,
    );
  }
  if (input.helpersState !== "ok" || input.helpers == null) {
    return check(
      "qr",
      "unknown",
      "Öffentlicher QR ist da; Helfer-QR nicht prüfbar.",
      qrLink,
    );
  }
  const validHelpers = input.helpers.filter((token) => isValidHelper(token, input.nowIso));
  if (validHelpers.length === 0) {
    return check(
      "qr",
      "attention",
      "Öffentlicher QR verfügbar; kein gültiger Helfer-QR.",
      hrefs(input.tournamentId, input.slug).helpers,
    );
  }
  return check("qr", "ready", "Öffentlicher QR und Helfer-QR verfügbar.", qrLink);
}

function evaluateInfoSent(input: TournamentReadinessInput): ReadinessCheckResult {
  const link = hrefs(input.tournamentId, input.slug).communications;
  if (input.communicationsState !== "ok" || input.communications == null) {
    return check(
      "info_sent",
      "unknown",
      "Versand der Turnierinfo nicht zuverlässig nachweisbar.",
      link,
    );
  }
  const sentInfo = input.communications.filter((row) => {
    if (row.type !== "tournament-info") return false;
    if (!row.sentAt || row.sentCount <= 0) return false;
    return row.status === "sent" || row.status === "partially_sent";
  });
  if (sentInfo.length === 0) {
    return check(
      "info_sent",
      "attention",
      "Keine nachweisbar versendete Turnierinfo (Typ Turnierinfo).",
      link,
    );
  }
  const partial = sentInfo.some((row) => row.status === "partially_sent");
  if (partial) {
    return check(
      "info_sent",
      "attention",
      "Turnierinfo nur teilweise versendet.",
      link,
    );
  }
  return check(
    "info_sent",
    "ready",
    "Turnierinfo nachweisbar versendet.",
    link,
  );
}

export function computeReadinessPercent(
  checks: readonly ReadinessCheckResult[],
): number | null {
  const counted = checks.filter((item) => item.status !== "na");
  if (counted.length === 0) return null;
  const passed = counted.filter((item) => item.status === "ready").length;
  return Math.round((passed / counted.length) * 100);
}

export function deriveOverallReadiness(
  checks: readonly ReadinessCheckResult[],
): ReadinessOverallStatus {
  if (checks.some((item) => item.status === "blocked")) return "blocked";
  if (checks.some((item) => item.status === "unknown")) return "unknown";
  if (checks.some((item) => item.status === "attention")) return "attention";
  if (checks.every((item) => item.status === "na")) return "unknown";
  return "ready";
}

function issuesFromChecks(checks: readonly ReadinessCheckResult[]): ReadinessIssue[] {
  return checks
    .filter(
      (item): item is ReadinessCheckResult & {
        status: Exclude<ReadinessCheckStatus, "ready" | "na">;
      } => item.status === "attention" || item.status === "blocked" || item.status === "unknown",
    )
    .map((item) => ({
      id: `${item.id}:${item.status}`,
      checkId: item.id,
      status: item.status,
      message: `${item.label}: ${item.detail}`,
      href: item.href,
      hrefLabel: item.hrefLabel,
    }));
}

export function evaluateTournamentReadiness(
  input: TournamentReadinessInput,
): TournamentReadinessResult {
  const checks: ReadinessCheckResult[] = [
    evaluateCapacity(input),
    evaluatePayment(input),
    evaluateScheduleExists(input),
    evaluateSchedulePublished(input),
    evaluateFieldTime(input),
    evaluateConflicts(input),
    evaluatePublicLive(input),
    evaluateHelpers(input),
    evaluateQr(input),
    evaluateInfoSent(input),
  ];
  const overall = deriveOverallReadiness(checks);
  const percent = computeReadinessPercent(checks);
  return {
    tournamentId: input.tournamentId,
    overall,
    overallLabel: READINESS_STATUS_LABELS[overall],
    percent,
    checks,
    issues: issuesFromChecks(checks),
  };
}

export function unknownTournamentReadiness(
  tournamentId: string,
  reason = "Readiness-Daten konnten nicht geladen werden.",
): TournamentReadinessResult {
  const checks: ReadinessCheckResult[] = READINESS_CHECK_IDS.map((id) => ({
    id,
    label: CHECK_LABELS[id],
    status: "unknown",
    detail: reason,
    href: `/admin/steuerung?tournament=${encodeURIComponent(tournamentId)}`,
    hrefLabel: "Steuerung",
  }));
  return {
    tournamentId,
    overall: "unknown",
    overallLabel: READINESS_STATUS_LABELS.unknown,
    percent: null,
    checks,
    issues: issuesFromChecks(checks),
  };
}

export function readinessChipText(result: TournamentReadinessResult): string {
  if (result.overall === "unknown" || result.percent == null) {
    return result.overallLabel;
  }
  if (result.overall === "blocked") {
    return `${result.percent}% · ${result.overallLabel}`;
  }
  return `${result.percent}% · ${result.overallLabel}`;
}
