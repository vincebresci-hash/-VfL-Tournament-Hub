import "server-only";

import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import { readHelperSessionHash } from "@/lib/control/helper-session";
import {
  tournamentScoringEnabled,
} from "@/lib/schedule/tournament-navigation";
import { parseCompetitionFormat } from "@/lib/schedule/competition-config";
import { assignTeamDisplayNames } from "@/lib/schedule/team-numbering";
import {
  HELPER_APPLICATION_BASE_COLUMNS,
  HELPER_APPLICATION_DISPLAY_COLUMNS,
  HELPER_EXTERNAL_BASE_COLUMNS,
  HELPER_EXTERNAL_DISPLAY_COLUMNS,
  selectWithOptionalDisplayNameColumns,
} from "@/lib/db/participant-display-name-compat";
import type {
  MatchPhaseRow,
  MatchStatusRow,
  TournamentMatchRow,
} from "@/lib/supabase/database";

/**
 * Release 7.1B — server-only reads for the field-scoped helper page.
 *
 * Service role is used ONLY here and in helper-live-actions / the exchange
 * route; every read is scoped by the tournament + field resolved from a valid
 * helper session (hash lookup via `resolve_helper_session`).
 */

export type HelperContext = {
  tournamentId: string;
  fieldId: string;
  tokenId: string;
  sessionHash: string;
};

export type HelperContextResult =
  | { ok: true; context: HelperContext }
  | {
      ok: false;
      reason: "no-session" | "invalid" | "unavailable";
    };

export async function resolveHelperContext(): Promise<HelperContextResult> {
  const sessionHash = await readHelperSessionHash();
  if (!sessionHash) {
    return { ok: false, reason: "no-session" };
  }

  const admin = createServiceRoleClientIfConfigured();
  if (!admin) {
    return { ok: false, reason: "unavailable" };
  }

  const { data, error } = await admin.rpc("resolve_helper_session", {
    p_session_hash: sessionHash,
  });
  if (error || !data) {
    return { ok: false, reason: "invalid" };
  }

  const payload = data as {
    tournament_id?: string;
    field_id?: string;
    token_id?: string;
  };
  if (!payload.tournament_id || !payload.field_id || !payload.token_id) {
    return { ok: false, reason: "invalid" };
  }

  return {
    ok: true,
    context: {
      tournamentId: payload.tournament_id,
      fieldId: payload.field_id,
      tokenId: payload.token_id,
      sessionHash,
    },
  };
}

export type HelperMatchView = {
  id: string;
  status: "scheduled" | "live" | "completed" | "cancelled";
  phase: "group" | "knockout";
  homeLabel: string;
  awayLabel: string;
  scheduledAt: string | null;
  durationMinutes: number;
  sortOrder: number;
  rowVersion: number;
  liveHomeScore: number | null;
  liveAwayScore: number | null;
  officialHomeScore: number | null;
  officialAwayScore: number | null;
  pausedAt: string | null;
  actualStartedAt: string | null;
  pauseTotalSeconds: number;
  decidedBy: "regular" | "penalties";
};

export type HelperFieldView = {
  tournamentId: string;
  tournamentName: string;
  fieldId: string;
  fieldName: string;
  scoringEnabled: boolean;
  /** Server timestamp at load time (Release 7.1C countdown base). */
  serverNowIso: string;
  matches: HelperMatchView[];
};

function asStatus(value: MatchStatusRow): HelperMatchView["status"] {
  return value === "live" || value === "completed" || value === "cancelled"
    ? value
    : "scheduled";
}

function asPhase(value: MatchPhaseRow): HelperMatchView["phase"] {
  return value === "knockout" ? "knockout" : "group";
}

function sideLabel(
  labels: Record<string, string>,
  applicationId: string | null,
  externalId: string | null | undefined,
  seed: number | null | undefined,
  fallback: string,
) {
  if (applicationId && labels[applicationId]) return labels[applicationId];
  if (externalId && labels[externalId]) return labels[externalId];
  if (typeof seed === "number") return `Platz ${seed}`;
  return fallback;
}

/** Field-scoped view for a validated helper session. Service role, read only. */
export async function loadHelperFieldView(
  context: HelperContext,
): Promise<HelperFieldView | null> {
  const admin = createServiceRoleClientIfConfigured();
  if (!admin) {
    return null;
  }

  const [tournamentResult, fieldResult, matchesResult, appsCompat, externalCompat] =
    await Promise.all([
      admin
        .from("tournaments")
        .select("id, name, age_group, play_format, competition_format")
        .eq("id", context.tournamentId)
        .maybeSingle(),
      admin
        .from("tournament_fields")
        .select("id, name")
        .eq("id", context.fieldId)
        .eq("tournament_id", context.tournamentId)
        .maybeSingle(),
      admin
        .from("tournament_matches")
        .select("*")
        .eq("tournament_id", context.tournamentId)
        .eq("field_id", context.fieldId)
        .order("scheduled_at", { ascending: true, nullsFirst: false })
        .order("sort_order", { ascending: true }),
      selectWithOptionalDisplayNameColumns({
        label: "Helfer-Bewerbungen",
        withDisplayName: () =>
          admin
            .from("applications")
            .select(HELPER_APPLICATION_DISPLAY_COLUMNS)
            .eq("tournament_id", context.tournamentId)
            .eq("status", "accepted"),
        withoutDisplayName: () =>
          admin
            .from("applications")
            .select(HELPER_APPLICATION_BASE_COLUMNS)
            .eq("tournament_id", context.tournamentId)
            .eq("status", "accepted"),
      }),
      selectWithOptionalDisplayNameColumns({
        label: "Helfer-Externe",
        withDisplayName: () =>
          admin
            .from("tournament_external_teams")
            .select(HELPER_EXTERNAL_DISPLAY_COLUMNS)
            .eq("tournament_id", context.tournamentId),
        withoutDisplayName: () =>
          admin
            .from("tournament_external_teams")
            .select(HELPER_EXTERNAL_BASE_COLUMNS)
            .eq("tournament_id", context.tournamentId),
      }),
    ]);

  if (!tournamentResult.data || !fieldResult.data || matchesResult.error) {
    return null;
  }

  const labels = assignTeamDisplayNames([
    ...appsCompat.rows.map((row) => {
      const typed = row as typeof row & {
        display_name?: string | null;
        display_name_manual_override?: boolean | null;
      };
      return {
        participantId: String(typed.id),
        clubId: typed.club_id ? String(typed.club_id) : null,
        clubName: typed.club_name ? String(typed.club_name) : null,
        teamName: typed.team_name ? String(typed.team_name) : null,
        override:
          typed.display_name_manual_override && typed.display_name
            ? String(typed.display_name).trim()
            : null,
      };
    }),
    ...externalCompat.rows.map((row) => {
      const typed = row as typeof row & {
        display_name?: string | null;
        display_name_manual_override?: boolean | null;
      };
      return {
        participantId: String(typed.id),
        clubId: typed.club_id ? String(typed.club_id) : null,
        clubName: typed.club_name ? String(typed.club_name) : null,
        teamName: typed.team_name ? String(typed.team_name) : String(typed.name ?? ""),
        override:
          typed.display_name_manual_override && typed.display_name
            ? String(typed.display_name).trim()
            : null,
      };
    }),
  ]);

  const matches = ((matchesResult.data ?? []) as TournamentMatchRow[]).map(
    (row): HelperMatchView => ({
      id: row.id,
      status: asStatus(row.status),
      phase: asPhase(row.phase),
      homeLabel: sideLabel(
        labels,
        row.home_application_id,
        row.home_external_team_id,
        row.home_seed,
        "Heim",
      ),
      awayLabel: sideLabel(
        labels,
        row.away_application_id,
        row.away_external_team_id,
        row.away_seed,
        "Gast",
      ),
      scheduledAt: row.scheduled_at,
      durationMinutes: row.duration_minutes,
      sortOrder: row.sort_order,
      rowVersion: row.row_version ?? 1,
      liveHomeScore: row.live_home_score ?? null,
      liveAwayScore: row.live_away_score ?? null,
      officialHomeScore: row.home_score,
      officialAwayScore: row.away_score,
      pausedAt: row.paused_at ?? null,
      actualStartedAt: row.actual_started_at ?? null,
      pauseTotalSeconds: row.pause_total_seconds ?? 0,
      decidedBy: row.decided_by === "penalties" ? "penalties" : "regular",
    }),
  );

  return {
    tournamentId: context.tournamentId,
    tournamentName: String(tournamentResult.data.name),
    fieldId: context.fieldId,
    fieldName: String(fieldResult.data.name),
    scoringEnabled: scoringEnabledFromTournamentRow(tournamentResult.data),
    serverNowIso: new Date().toISOString(),
    matches,
  };
}

function scoringEnabledFromTournamentRow(row: {
  competition_format?: string | null;
  age_group?: string | null;
  play_format?: string | null;
}): boolean {
  const parsed = parseCompetitionFormat(row.competition_format ?? null);
  return tournamentScoringEnabled({
    competitionFormat: parsed.ok ? parsed.format : null,
    ageGroup: row.age_group,
    playFormat: row.play_format,
  });
}

/** Authoritative Bambini/no-scoring check for helper scoring mutations. */
export async function helperTournamentScoringEnabled(
  tournamentId: string,
): Promise<boolean> {
  const admin = createServiceRoleClientIfConfigured();
  if (!admin) {
    return false;
  }
  const { data } = await admin
    .from("tournaments")
    .select("age_group, play_format, competition_format")
    .eq("id", tournamentId)
    .maybeSingle();
  if (!data) {
    return false;
  }
  return scoringEnabledFromTournamentRow(data);
}
