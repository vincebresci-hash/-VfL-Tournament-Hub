"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { planChampionsLeagueKnockoutQualifierFill, writesFromAssignments } from "@/lib/db/knockout-qualifier-fill";
import { buildHelperKnockoutPreparation, scopeHelperQualifierAssignments } from "@/lib/control/helper-knockout-preparation";
import { tournamentCompetitionEditLock } from "@/lib/schedule/tournament-edit-lock";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import {
  helperTournamentScoringEnabled,
  resolveHelperContext,
  type HelperContext,
} from "@/lib/db/helper-field-queries";
import { runPostFinishKnockoutControl } from "@/lib/db/knockout-post-finish";
import {
  isModuleFWritesEnabled,
  MODULE_F_WRITES_DISABLED_MESSAGE,
} from "@/lib/admin/ops-write-gates";

/**
 * Release 7.1B — helper (field volunteer) match mutations.
 *
 * Authorization = valid helper session cookie. The cookie secret is hashed and
 * passed to SECURITY DEFINER RPCs that re-validate session, token, expiry,
 * tournament lock, field scope and optimistic `row_version`. Service role is
 * used here (server only); it is never exposed to client components.
 *
 * Interim scores go to live_* columns. Official scores are written exclusively
 * by `helper_finish_match` (status → completed).
 */

export type HelperActionCode =
  | "ok"
  | "unauthorized"
  | "conflict"
  | "locked"
  | "invalid"
  | "bambini"
  | "unavailable"
  | "error";

export type HelperActionResult = {
  error: string | null;
  code: HelperActionCode;
  rowVersion?: number;
};

const SESSION_ERROR =
  "Zugang ungültig oder abgelaufen. Bitte den Helfer-QR erneut scannen.";
const CONFLICT_ERROR =
  "Das Spiel wurde zwischenzeitlich geändert. Die Ansicht wird aktualisiert – bitte erneut versuchen.";

function fail(code: HelperActionCode, error: string): HelperActionResult {
  return { error, code };
}

function mapRpcError(error: { message?: string; code?: string }): HelperActionResult {
  const message = error.message ?? "";
  if (error.code === "40001" || message.includes("Row version conflict")) {
    return fail("conflict", CONFLICT_ERROR);
  }
  if (error.code === "42501" || message.includes("scope violation")) {
    return fail("unauthorized", SESSION_ERROR);
  }
  if (
    error.code === "23514" ||
    message.includes("Steuerung ist gesperrt") ||
    message.includes("Tournament locked")
  ) {
    return fail("locked", "Das Turnier ist abgeschlossen. Steuerung ist gesperrt.");
  }
  if (message.includes("Incomplete simultaneous start cohort")) {
    return fail("invalid", "Nicht alle geplanten Felder sind startbereit. Bitte Feldstatus aktualisieren und prüfen.");
  }
  if (message.includes("Match is not live")) {
    return fail("invalid", "Das Spiel läuft nicht (mehr).");
  }
  if (message.includes("Field already has an active match")) {
    return fail(
      "invalid",
      "Auf diesem Feld läuft bereits ein Spiel. Bitte zuerst beenden.",
    );
  }
  if (message.includes("cannot be started")) {
    return fail("invalid", "Das Spiel kann nicht gestartet werden.");
  }
  if (message.includes("cannot be finished")) {
    return fail("invalid", "Das Spiel kann nicht beendet werden.");
  }
  if (message.includes("cannot be reset")) {
    return fail(
      "invalid",
      "Nur laufende oder pausierte Spiele können zurückgesetzt werden. Beendete Spiele setzt die Turnierleitung zurück.",
    );
  }
  if (message.includes("Penalty scores required")) {
    return fail("invalid", "Bitte das Ergebnis des Elfmeterschießens eintragen.");
  }
  if (message.includes("Extra time not configured")) {
    return fail("invalid", "Für dieses Turnier ist keine Verlängerung vorgesehen.");
  }
  if (message.includes("Extra time requires knockout draw")) {
    return fail("invalid", "Verlängerung nur bei Unentschieden im K.-o.-Spiel.");
  }
  if (message.includes("Regulation time not over")) {
    return fail("invalid", "Die reguläre Spielzeit ist noch nicht abgelaufen.");
  }
  if (message.includes("Extra time already started")) {
    return fail("invalid", "Die Verlängerung wurde bereits gestartet.");
  }
  if (error.code === "22023") {
    return fail("invalid", "Ungültige Eingabe.");
  }
  if (
    /Could not find the function|schema cache|PGRST202|does not exist/i.test(message)
  ) {
    return fail(
      "unavailable",
      "Diese Funktion steht nach der nächsten Systemaktualisierung zur Verfügung.",
    );
  }
  return fail("error", "Die Aktion konnte nicht gespeichert werden.");
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function isRowVersion(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function isScore(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 99
  );
}

async function requireHelper(): Promise<
  | { ok: true; context: HelperContext; admin: NonNullable<ReturnType<typeof createServiceRoleClientIfConfigured>> }
  | { ok: false; result: HelperActionResult }
> {
  const resolved = await resolveHelperContext();
  if (!resolved.ok) {
    return {
      ok: false,
      result:
        resolved.reason === "unavailable"
          ? fail("unavailable", "Der Helfer-Dienst ist derzeit nicht verfügbar.")
          : fail("unauthorized", SESSION_ERROR),
    };
  }

  const admin = createServiceRoleClientIfConfigured();
  if (!admin) {
    return {
      ok: false,
      result: fail("unavailable", "Der Helfer-Dienst ist derzeit nicht verfügbar."),
    };
  }

  return { ok: true, context: resolved.context, admin };
}

function revalidateHelperSurfaces(context: HelperContext) {
  // Multi-field access: every granted field page may show this match's state.
  for (const fieldId of new Set([context.fieldId, ...context.fieldIds])) {
    revalidatePath(`/helper/feld/${fieldId}`);
  }
  if (context.fieldIds.length > 1) {
    revalidatePath("/helper/uebersicht");
  }
  revalidatePath(`/admin/turniere/${context.tournamentId}/steuerung`);
  revalidatePath("/live");
}

function rowVersionFrom(data: unknown): number | undefined {
  const value = (data as { row_version?: unknown } | null)?.row_version;
  return typeof value === "number" ? value : undefined;
}

export async function helperStartMatchAction(
  matchId: string,
  expectedRowVersion: number,
): Promise<HelperActionResult> {
  if (!isUuid(matchId) || !isRowVersion(expectedRowVersion)) {
    return fail("invalid", "Ungültige Eingabe.");
  }

  const helper = await requireHelper();
  if (!helper.ok) return helper.result;

  const { data, error } = await helper.admin.rpc("helper_start_match", {
    p_session_hash: helper.context.sessionHash,
    p_match_id: matchId,
    p_expected_row_version: expectedRowVersion,
  });
  if (error) return mapRpcError(error);

  revalidateHelperSurfaces(helper.context);
  return { error: null, code: "ok", rowVersion: rowVersionFrom(data) };
}

/**
 * The whole cohort is started inside one database transaction. A stale/invalid
 * member aborts every start; no sequential browser calls or partial starts.
 */
export async function helperStartMatchesTogetherAction(
  matches: { matchId: string; expectedRowVersion: number }[],
): Promise<HelperActionResult> {
  if (
    process.env.VERCEL_ENV === "preview" ||
    !Array.isArray(matches) || matches.length < 2 || matches.length > 12 ||
    matches.some((m) => !m || !isUuid(m.matchId) || !isRowVersion(m.expectedRowVersion)) ||
    new Set(matches.map((m) => m.matchId)).size !== matches.length
  ) {
    return fail("invalid", "Gemeinsamer Start nicht verfügbar oder ungültige Auswahl.");
  }
  const helper = await requireHelper();
  if (!helper.ok) return helper.result;
  if (helper.context.fieldIds.length < matches.length) return fail("unauthorized", SESSION_ERROR);
  const { error } = await helper.admin.rpc("helper_start_matches_together", {
    p_session_hash: helper.context.sessionHash,
    p_match_ids: matches.map((m) => m.matchId),
    p_expected_row_versions: matches.map((m) => m.expectedRowVersion),
  });
  if (error) return mapRpcError(error);
  revalidateHelperSurfaces(helper.context);
  return { error: null, code: "ok" };
}

export async function helperSetLiveScoreAction(
  matchId: string,
  expectedRowVersion: number,
  liveHomeScore: number,
  liveAwayScore: number,
  liveHomePenalties: number | null = null,
  liveAwayPenalties: number | null = null,
  goalSide: "home" | "away" | null = null,
): Promise<HelperActionResult> {
  if (
    !isUuid(matchId) ||
    !isRowVersion(expectedRowVersion) ||
    !isScore(liveHomeScore) ||
    !isScore(liveAwayScore) ||
    (liveHomePenalties !== null && !isScore(liveHomePenalties)) ||
    (liveAwayPenalties !== null && !isScore(liveAwayPenalties))
  ) {
    return fail("invalid", "Bitte gültige Tore (0–99) eintragen.");
  }

  const helper = await requireHelper();
  if (!helper.ok) return helper.result;

  // Bambini / "ohne Wertung": no scoring mutations, authoritative server check.
  if (!(await helperTournamentScoringEnabled(helper.context.tournamentId))) {
    return fail("bambini", "Bei diesem Turnier wird kein Ergebnis erfasst.");
  }

  if (goalSide !== null && goalSide !== "home" && goalSide !== "away") return fail("invalid", "Ungültige Toraktion.");
  // One validated RPC. A missing wrapper (preview DB without migration) is the
  // only fallback; never retry conflicts or a potentially committed write.
  if (goalSide && liveHomePenalties === null && liveAwayPenalties === null) {
    const goal = await helper.admin.rpc("helper_set_live_score_with_goal", {
      p_session_hash: helper.context.sessionHash, p_match_id: matchId,
      p_expected_row_version: expectedRowVersion, p_live_home_score: liveHomeScore,
      p_live_away_score: liveAwayScore, p_goal_side: goalSide,
    });
    if (!goal.error) {
      revalidateHelperSurfaces(helper.context);
      return { error: null, code: "ok", rowVersion: rowVersionFrom(goal.data) };
    }
    if (goal.error.code !== "PGRST202") return mapRpcError(goal.error);
  }
  const { data, error } = await helper.admin.rpc("helper_set_live_score", {
    p_session_hash: helper.context.sessionHash,
    p_match_id: matchId,
    p_expected_row_version: expectedRowVersion,
    p_live_home_score: liveHomeScore,
    p_live_away_score: liveAwayScore,
    p_live_home_penalties: liveHomePenalties,
    p_live_away_penalties: liveAwayPenalties,
  });
  if (error) return mapRpcError(error);

  revalidateHelperSurfaces(helper.context);
  return { error: null, code: "ok", rowVersion: rowVersionFrom(data) };
}

export async function helperPauseResumeAction(
  matchId: string,
  expectedRowVersion: number,
  pause: boolean,
): Promise<HelperActionResult> {
  if (!isUuid(matchId) || !isRowVersion(expectedRowVersion) || typeof pause !== "boolean") {
    return fail("invalid", "Ungültige Eingabe.");
  }

  const helper = await requireHelper();
  if (!helper.ok) return helper.result;

  const { data, error } = await helper.admin.rpc("helper_pause_resume_match", {
    p_session_hash: helper.context.sessionHash,
    p_match_id: matchId,
    p_expected_row_version: expectedRowVersion,
    p_pause: pause,
  });
  if (error) return mapRpcError(error);

  revalidateHelperSurfaces(helper.context);
  return { error: null, code: "ok", rowVersion: rowVersionFrom(data) };
}

/**
 * Start the formal extra-time period (KO draw after regulation time). The RPC
 * re-validates session, field scope, KO phase, draw, regulation end, tournament
 * extra-time config and Bambini. Until the prepared Release 7.1.1 SQL is
 * applied the RPC is missing and this returns "unavailable".
 */
export async function helperStartExtraTimeAction(
  matchId: string,
  expectedRowVersion: number,
): Promise<HelperActionResult> {
  if (!isUuid(matchId) || !isRowVersion(expectedRowVersion)) {
    return fail("invalid", "Ungültige Eingabe.");
  }

  const helper = await requireHelper();
  if (!helper.ok) return helper.result;

  if (!(await helperTournamentScoringEnabled(helper.context.tournamentId))) {
    return fail("bambini", "Bei diesem Turnier gibt es keine Verlängerung.");
  }

  const { data, error } = await helper.admin.rpc("helper_start_extra_time", {
    p_session_hash: helper.context.sessionHash,
    p_match_id: matchId,
    p_expected_row_version: expectedRowVersion,
  });
  if (error) return mapRpcError(error);

  revalidateHelperSurfaces(helper.context);
  return { error: null, code: "ok", rowVersion: rowVersionFrom(data) };
}

export type HelperFinishOptions = {
  decidedBy?: "regular" | "penalties";
  homePenalties?: number | null;
  awayPenalties?: number | null;
};

/**
 * Live/paused → scheduled (unplayed). Same clear-fields contract as admin
 * `reset_match_result_to_unplayed`, but helper-scoped: own field only, never
 * completed matches, never clears KO participants / schedule. No auto-start.
 */
export async function helperResetLiveMatchAction(
  matchId: string,
  expectedRowVersion: number,
): Promise<HelperActionResult> {
  if (!isUuid(matchId) || !isRowVersion(expectedRowVersion)) {
    return fail("invalid", "Ungültige Eingabe.");
  }

  const helper = await requireHelper();
  if (!helper.ok) return helper.result;

  const { data, error } = await helper.admin.rpc("helper_reset_live_match_to_unplayed", {
    p_session_hash: helper.context.sessionHash,
    p_match_id: matchId,
    p_expected_row_version: expectedRowVersion,
  });
  if (error) return mapRpcError(error);

  revalidateHelperSurfaces(helper.context);
  return { error: null, code: "ok", rowVersion: rowVersionFrom(data) };
}

export async function helperFinishMatchAction(
  matchId: string,
  expectedRowVersion: number,
  options: HelperFinishOptions = {},
): Promise<HelperActionResult> {
  const decidedBy = options.decidedBy === "penalties" ? "penalties" : "regular";
  const homePenalties = options.homePenalties ?? null;
  const awayPenalties = options.awayPenalties ?? null;

  if (
    !isUuid(matchId) ||
    !isRowVersion(expectedRowVersion) ||
    (homePenalties !== null && !isScore(homePenalties)) ||
    (awayPenalties !== null && !isScore(awayPenalties))
  ) {
    return fail("invalid", "Ungültige Eingabe.");
  }

  const helper = await requireHelper();
  if (!helper.ok) return helper.result;

  // Scores are taken from the stored interim values by the RPC (never from the
  // client), so a stale/forged client cannot inject an official score.
  const { data, error } = await helper.admin.rpc("helper_finish_match", {
    p_session_hash: helper.context.sessionHash,
    p_match_id: matchId,
    p_expected_row_version: expectedRowVersion,
    p_decided_by: decidedBy,
    p_home_penalties: homePenalties,
    p_away_penalties: awayPenalties,
  });
  if (error) return mapRpcError(error);

  // Module F: after a successful helper finish, fill KO placeholders and
  // advance winners. Tournament scope comes only from the helper session.
  // Official result stays committed; a fill/advance failure is reported so the
  // helper can retry the idempotent finish path.
  try {
    const knockout = await runPostFinishKnockoutControl({
      tournamentId: helper.context.tournamentId,
      matchId,
      client: helper.admin as never,
    });
    if (knockout.error) {
      revalidateHelperSurfaces(helper.context);
      return fail("error", knockout.error);
    }
  } catch {
    revalidateHelperSurfaces(helper.context);
    return fail(
      "error",
      "Das Ergebnis ist gespeichert. Die K.-o.-Übernahme konnte nicht abgeschlossen werden. Bitte erneut versuchen.",
    );
  }

  revalidateHelperSurfaces(helper.context);
  return { error: null, code: "ok", rowVersion: rowVersionFrom(data) };
}

export async function helperAssignKnockoutParticipantsAction(input: {
  matchId: string;
  expectedRowVersion: number;
  homeApplicationId: string | null;
  homeExternalTeamId: string | null;
  awayApplicationId: string | null;
  awayExternalTeamId: string | null;
}): Promise<HelperActionResult> {
  if (
    !isUuid(input.matchId) ||
    !isRowVersion(input.expectedRowVersion) ||
    (input.homeApplicationId !== null && !isUuid(input.homeApplicationId)) ||
    (input.homeExternalTeamId !== null && !isUuid(input.homeExternalTeamId)) ||
    (input.awayApplicationId !== null && !isUuid(input.awayApplicationId)) ||
    (input.awayExternalTeamId !== null && !isUuid(input.awayExternalTeamId))
  ) {
    return fail("invalid", "Ungültige Eingabe.");
  }
  if (
    (input.homeApplicationId && input.homeExternalTeamId) ||
    (input.awayApplicationId && input.awayExternalTeamId)
  ) {
    return fail("invalid", "Ungültige Mannschaftszuordnung.");
  }

  if (!isModuleFWritesEnabled()) {
    return fail("unavailable", MODULE_F_WRITES_DISABLED_MESSAGE);
  }

  const helper = await requireHelper();
  if (!helper.ok) return helper.result;

  const { data, error } = await helper.admin.rpc("helper_assign_knockout_participants", {
    p_session_hash: helper.context.sessionHash,
    p_match_id: input.matchId,
    p_expected_row_version: input.expectedRowVersion,
    p_home_application_id: input.homeApplicationId,
    p_home_external_team_id: input.homeExternalTeamId,
    p_away_application_id: input.awayApplicationId,
    p_away_external_team_id: input.awayExternalTeamId,
  });
  if (error) {
    if ((error.message ?? "").includes("Participant is not in this tournament")) {
      return fail("invalid", "Nur bestätigte Turniermannschaften können zugeordnet werden.");
    }
    if ((error.message ?? "").includes("cannot play against itself")) {
      return fail("invalid", "Ein Team kann nicht gegen sich selbst spielen.");
    }
    if ((error.message ?? "").includes("unplayed match")) {
      return fail("invalid", "Mannschaften können nur vor Spielbeginn zugeordnet werden.");
    }
    if ((error.message ?? "").includes("nur einmal spielen")) {
      return fail("invalid", "Ein Team darf in derselben K.-o.-Runde nur einmal spielen.");
    }
    return mapRpcError(error);
  }

  revalidateHelperSurfaces(helper.context);
  return { error: null, code: "ok", rowVersion: rowVersionFrom(data) };
}

/**
 * Manual retry of the existing automatic qualifier fill, limited to a valid
 * helper session's granted fields. No IDs are accepted from the browser.
 * Each match uses the existing helper RPC (session + field + row_version +
 * unplayed validation and audit). A concurrent conflict stops further writes.
 */
export async function helperFillKnockoutQualifiersAction(): Promise<{
  error: string | null;
  notice: string | null;
}> {
  const errorResult = (error: string) => ({ error, notice: null });
  if (process.env.VERCEL_ENV === "preview") {
    return errorResult("Die Testvorschau ist zum Schutz der produktiven Daten schreibgeschützt.");
  }
  if (!isModuleFWritesEnabled()) return errorResult(MODULE_F_WRITES_DISABLED_MESSAGE);
  const helper = await requireHelper();
  if (!helper.ok) return errorResult(helper.result.error ?? SESSION_ERROR);
  const tournamentId = helper.context.tournamentId;
  // As in the field view, read with the public client, NOT direct service-role SELECT.
  const supabase = await createClient();
  const [config, planned, tournament] = await Promise.all([
    readStoredLeagueScheduleConfig(tournamentId, supabase),
    planChampionsLeagueKnockoutQualifierFill(tournamentId, supabase),
    supabase.from("tournaments").select("status, lifecycle_state, archived_at")
      .eq("id", tournamentId).maybeSingle(),
  ]);
  if (tournament.error || !tournament.data || planned.error || !planned.stage) {
    return errorResult(planned.error ?? "Die Qualifikation konnte nicht sicher gelesen werden. Bitte aktualisieren.");
  }
  const lock = tournamentCompetitionEditLock({
    status: tournament.data.status, lifecycleState: tournament.data.lifecycle_state,
    archivedAt: tournament.data.archived_at,
  });
  const model = buildHelperKnockoutPreparation({
    stage: planned.stage, config, locked: lock.locked,
    tournamentId, grantedFieldIds: helper.context.fieldIds,
  });
  if (model?.status === "assigned") {
    return { error: null, notice: "Alle Qualifizierten sind bereits eingesetzt." };
  }
  if (model?.status !== "ready") {
    return errorResult(model?.message ?? "Die Qualifikation ist noch nicht verfügbar.");
  }
  if (!model.canFillScoped) {
    return errorResult("Auf den freigegebenen Feldern sind keine freien Qualifikationsplätze vorhanden.");
  }
  const scopedAssignments = scopeHelperQualifierAssignments({
    stage: planned.stage, assignments: planned.assignments, cutoff: model.cutoff,
    tournamentId, grantedFieldIds: helper.context.fieldIds,
  });
  if (scopedAssignments.length !== model.scopedSlotCount - model.scopedAssignedCount) {
    return errorResult("Die Paarungen wurden zwischenzeitlich geändert. Bitte aktualisieren und prüfen.");
  }
  const prepared = writesFromAssignments(planned.stage, scopedAssignments);
  if (prepared.error || prepared.writes.length === 0) {
    return errorResult(prepared.error ?? "Es waren keine freien Plätze auf deinen Feldern zu übernehmen.");
  }

  let savedMatches = 0;
  let writeError: string | null = null;
  for (const write of prepared.writes) {
    const { error } = await helper.admin.rpc("helper_assign_knockout_participants", {
      p_session_hash: helper.context.sessionHash,
      p_match_id: write.id,
      p_expected_row_version: write.expected_row_version,
      p_home_application_id: write.home_application_id,
      p_home_external_team_id: write.home_external_team_id,
      p_away_application_id: write.away_application_id,
      p_away_external_team_id: write.away_external_team_id,
    });
    if (error) {
      writeError = mapRpcError(error).error ?? "Die Übernahme konnte nicht abgeschlossen werden.";
      break;
    }
    savedMatches += 1;
  }
  revalidateHelperSurfaces(helper.context);
  revalidatePath("/admin/steuerung");
  revalidatePath(`/admin/turniere/${tournamentId}/ko-runde`);
  if (writeError) {
    return {
      error: savedMatches > 0
        ? `${savedMatches} Paarung(en) wurden übernommen. Weitere Übernahme angehalten: ${writeError}`
        : writeError,
      notice: null,
    };
  }
  return {
    error: null,
    notice: `${scopedAssignments.length} freie Qualifikationsplätze auf deinen Feldern übernommen.`,
  };
}

