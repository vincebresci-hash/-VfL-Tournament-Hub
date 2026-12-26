/**
 * Release 7.1.2 Module B — batched, read-only readiness loader.
 * No writes. Avoids N+1 on tournament lists via `.in(tournament_id)`.
 * Pages past the PostgREST default 1000-row cap so every requested
 * tournament is scored from complete related rows.
 */

import { createClient } from "@/lib/supabase/server";
import { isMissingRelationError } from "@/lib/db/errors";
import { countConfirmedParticipants } from "@/lib/mein-turnierplan-participants";
import { isHelperServiceConfigured } from "@/lib/control/helper-service-config";
import {
  evaluateTournamentReadiness,
  unknownTournamentReadiness,
  type ReadinessCommunicationInput,
  type ReadinessFieldInput,
  type ReadinessHelperTokenInput,
  type ReadinessLoadState,
  type ReadinessMatchInput,
  type ReadinessPaymentInput,
  type TournamentReadinessResult,
} from "@/lib/admin/tournament-readiness";
import type { MatchStatus } from "@/types/schedule";
import type { TournamentRow } from "@/lib/supabase/database";

type QueryError = { message?: string; code?: string } | null;

const PAGE_SIZE = 1000;

function loadState(error: QueryError): ReadinessLoadState {
  if (!error) return "ok";
  return "missing";
}

function asMatchStatus(value: string): MatchStatus {
  if (value === "live" || value === "completed" || value === "cancelled") {
    return value;
  }
  return "scheduled";
}

async function selectInPages<T>(
  run: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: QueryError }>,
): Promise<{ data: T[]; error: QueryError }> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await run(from, from + PAGE_SIZE - 1);
    if (error) return { data: rows, error };
    const chunk = data ?? [];
    rows.push(...chunk);
    if (chunk.length < PAGE_SIZE) return { data: rows, error: null };
  }
}

export async function listTournamentReadiness(input: {
  tournamentIds: readonly string[];
  todayIso: string;
  nowIso: string;
}): Promise<Record<string, TournamentReadinessResult>> {
  const ids = [...new Set(input.tournamentIds.filter(Boolean))];
  const result: Record<string, TournamentReadinessResult> = {};
  if (ids.length === 0) return result;

  const supabase = await createClient();
  const helperServiceConfigured = isHelperServiceConfigured();

  const [
    tournamentsResult,
    applicationsResult,
    externalResult,
    matchesResult,
    fieldsResult,
    helpersResult,
    communicationsResult,
  ] = await Promise.all([
    selectInPages((from, to) =>
      supabase
        .from("tournaments")
        .select(
          "id, slug, status, date, archived_at, max_teams, entry_fee, live_published_at, minimum_rest_minutes",
        )
        .in("id", ids)
        .range(from, to),
    ),
    selectInPages((from, to) =>
      supabase
        .from("applications")
        .select("id, tournament_id, status, payment_status")
        .in("tournament_id", ids)
        .range(from, to),
    ),
    selectInPages((from, to) =>
      supabase
        .from("tournament_external_teams")
        .select("id, tournament_id, application_id, participation_status, external_active")
        .in("tournament_id", ids)
        .range(from, to),
    ),
    selectInPages((from, to) =>
      supabase
        .from("tournament_matches")
        .select(
          "id, tournament_id, status, field_id, scheduled_at, duration_minutes, home_application_id, away_application_id, home_external_team_id, away_external_team_id, actual_started_at, actual_ended_at, paused_at, pause_total_seconds, predicted_kickoff_at, sort_order, row_version",
        )
        .in("tournament_id", ids)
        .range(from, to),
    ),
    selectInPages((from, to) =>
      supabase
        .from("tournament_fields")
        .select("id, tournament_id, name")
        .in("tournament_id", ids)
        .range(from, to),
    ),
    selectInPages((from, to) =>
      supabase
        .from("tournament_helper_tokens")
        .select(
          "id, tournament_id, field_id, expires_at, revoked_at, tournament_helper_token_fields(field_id)",
        )
        .in("tournament_id", ids)
        .range(from, to),
    ),
    selectInPages((from, to) =>
      supabase
        .from("tournament_communications")
        .select("tournament_id, type, status, sent_at, sent_count")
        .in("tournament_id", ids)
        .range(from, to),
    ),
  ]);

  const helpersPlain = helpersResult.error
    ? await selectInPages((from, to) =>
        supabase
          .from("tournament_helper_tokens")
          .select("id, tournament_id, field_id, expires_at, revoked_at")
          .in("tournament_id", ids)
          .range(from, to),
      )
    : null;

  const tournamentState = loadState(tournamentsResult.error);
  const applicationsState = loadState(applicationsResult.error);
  const externalState = loadState(
    externalResult.error && !isMissingRelationError(externalResult.error)
      ? externalResult.error
      : null,
  );
  const matchesState = loadState(matchesResult.error);
  const fieldsState = loadState(fieldsResult.error);
  const helperError = helpersPlain ? helpersPlain.error : helpersResult.error;
  const helpersState = loadState(helperError);
  const communicationsState = loadState(communicationsResult.error);

  if (tournamentState !== "ok") {
    for (const id of ids) {
      result[id] = unknownTournamentReadiness(id);
    }
    return result;
  }

  const tournamentsById = new Map(
    ((tournamentsResult.data ?? []) as Array<
      Pick<
        TournamentRow,
        | "id"
        | "slug"
        | "status"
        | "date"
        | "archived_at"
        | "max_teams"
        | "entry_fee"
        | "live_published_at"
        | "minimum_rest_minutes"
      >
    >).map((row) => [row.id, row]),
  );

  const applications = (applicationsResult.data ?? []) as Array<{
    id: string;
    tournament_id: string;
    status: string;
    payment_status: string | null;
  }>;
  const externals = (externalResult.data ?? []) as Array<{
    id: string;
    tournament_id: string;
    application_id: string | null;
    participation_status: string | null;
    external_active: boolean | null;
  }>;
  const matches = (matchesResult.data ?? []) as Array<{
    id: string;
    tournament_id: string;
    status: string;
    field_id: string | null;
    scheduled_at: string | null;
    duration_minutes: number;
    home_application_id: string | null;
    away_application_id: string | null;
    home_external_team_id?: string | null;
    away_external_team_id?: string | null;
    actual_started_at?: string | null;
    actual_ended_at?: string | null;
    paused_at?: string | null;
    pause_total_seconds?: number | null;
    predicted_kickoff_at?: string | null;
    sort_order: number;
    row_version?: number | null;
  }>;
  const fields = (fieldsResult.data ?? []) as Array<{
    id: string;
    tournament_id: string;
    name: string;
  }>;
  const helperRows = (
    (helpersPlain ? helpersPlain.data : helpersResult.data) ?? []
  ) as Array<{
    id: string;
    tournament_id: string;
    field_id: string | null;
    expires_at: string;
    revoked_at: string | null;
    tournament_helper_token_fields?: Array<{ field_id: unknown }> | null;
  }>;
  const communications = (communicationsResult.data ?? []) as Array<{
    tournament_id: string;
    type: string;
    status: string;
    sent_at: string | null;
    sent_count: number | null;
  }>;

  for (const id of ids) {
    const row = tournamentsById.get(id);
    if (!row) {
      result[id] = unknownTournamentReadiness(id, "Turnierdatensatz fehlt.");
      continue;
    }

    const acceptedIds = applications
      .filter((app) => app.tournament_id === id && app.status === "accepted")
      .map((app) => app.id);
    const tournamentExternals = externals.filter((team) => team.tournament_id === id);
    const confirmedTeams =
      applicationsState === "ok"
        ? countConfirmedParticipants({
            acceptedApplicationIds: acceptedIds,
            externalTeams:
              externalState === "ok"
                ? tournamentExternals.map((team) => ({
                    participationStatus: team.participation_status ?? "detected",
                    externalActive: team.external_active !== false,
                    applicationId: team.application_id,
                  }))
                : [],
          })
        : null;

    const acceptedSet = new Set(acceptedIds);
    const confirmedExternalWithoutApplication = tournamentExternals.filter(
      (team) =>
        (team.participation_status ?? "") === "confirmed" &&
        team.external_active !== false &&
        (!team.application_id || !acceptedSet.has(team.application_id)),
    ).length;

    const acceptedPayments: ReadinessPaymentInput[] | null =
      applicationsState === "ok"
        ? applications
            .filter((app) => app.tournament_id === id && app.status === "accepted")
            .map((app) => ({
              applicationId: app.id,
              paymentStatus: app.payment_status ?? null,
            }))
        : null;

    const tournamentMatches: ReadinessMatchInput[] | null =
      matchesState === "ok"
        ? matches
            .filter((match) => match.tournament_id === id)
            .map((match) => ({
              id: match.id,
              status: asMatchStatus(match.status),
              fieldId: match.field_id,
              scheduledAt: match.scheduled_at,
              durationMinutes: match.duration_minutes,
              homeApplicationId: match.home_application_id,
              awayApplicationId: match.away_application_id,
              homeExternalTeamId: match.home_external_team_id ?? null,
              awayExternalTeamId: match.away_external_team_id ?? null,
              actualStartedAt: match.actual_started_at ?? null,
              actualEndedAt: match.actual_ended_at ?? null,
              pausedAt: match.paused_at ?? null,
              pauseTotalSeconds: match.pause_total_seconds ?? null,
              predictedKickoffAt: match.predicted_kickoff_at ?? null,
              sortOrder: match.sort_order,
              rowVersion: match.row_version ?? null,
            }))
        : null;

    const tournamentFields: ReadinessFieldInput[] | null =
      fieldsState === "ok"
        ? fields
            .filter((field) => field.tournament_id === id)
            .map((field) => ({ id: field.id, name: field.name }))
        : null;

    const helpers: ReadinessHelperTokenInput[] | null =
      helpersState === "ok"
        ? helperRows
            .filter((token) => token.tournament_id === id)
            .map((token) => {
              const extra = (token.tournament_helper_token_fields ?? [])
                .map((item) => (typeof item.field_id === "string" ? item.field_id : null))
                .filter((value): value is string => Boolean(value));
              const fieldIds = [
                ...new Set(
                  [token.field_id, ...extra].filter((value): value is string =>
                    Boolean(value),
                  ),
                ),
              ];
              return {
                expiresAt: token.expires_at,
                revokedAt: token.revoked_at,
                fieldIds,
              };
            })
        : null;

    const comms: ReadinessCommunicationInput[] | null =
      communicationsState === "ok"
        ? communications
            .filter((item) => item.tournament_id === id)
            .map((item) => ({
              type: item.type,
              status: item.status,
              sentAt: item.sent_at,
              sentCount: item.sent_count ?? 0,
            }))
        : null;

    result[id] = evaluateTournamentReadiness({
      tournamentId: id,
      slug: row.slug,
      status: row.status,
      date: row.date,
      archivedAt: row.archived_at ?? null,
      maxTeams: row.max_teams,
      entryFee: row.entry_fee ?? null,
      livePublishedAt: row.live_published_at ?? null,
      minimumRestMinutes: row.minimum_rest_minutes ?? null,
      todayIso: input.todayIso,
      nowIso: input.nowIso,
      confirmedTeams,
      confirmedTeamsState:
        applicationsState === "ok" ? "ok" : "missing",
      confirmedExternalWithoutApplication:
        externalState === "ok" ? confirmedExternalWithoutApplication : 0,
      acceptedPayments,
      paymentsState: applicationsState,
      matches: tournamentMatches,
      matchesState,
      fields: tournamentFields,
      fieldsState,
      helpers,
      helpersState,
      helperServiceConfigured,
      communications: comms,
      communicationsState,
    });
  }

  return result;
}

export function berlinTodayIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
