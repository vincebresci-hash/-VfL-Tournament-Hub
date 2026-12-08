import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import { readHelperSessionHash } from "@/lib/control/helper-session";
import {
  tournamentScoringEnabled,
} from "@/lib/schedule/tournament-navigation";
import { parseCompetitionFormat } from "@/lib/schedule/competition-config";
import { assignTeamDisplayNames } from "@/lib/schedule/team-numbering";
import {
  HELPER_EXTERNAL_BASE_COLUMNS,
  HELPER_EXTERNAL_DISPLAY_COLUMNS,
  selectWithOptionalDisplayNameColumns,
} from "@/lib/db/participant-display-name-compat";
import { resolveParticipantLogoUrl } from "@/lib/tournament-participants";
import type {
  MatchPhaseRow,
  MatchStatusRow,
  TournamentMatchRow,
  TournamentPublicRosterRow,
} from "@/lib/supabase/database";

/**
 * Release 7.1B — server-only reads for the field-scoped helper page.
 *
 * Session resolve uses service_role RPCs only (`resolve_helper_session`).
 * Tournament / field / match / roster reads use the public Supabase client:
 * production grants table SELECT / `tournament_public_roster` to anon /
 * authenticated, not to service_role. Direct service_role SELECTs on
 * `applications` / `tournament_external_teams` throw permission denied and
 * crash SSR (Owner digest 333169255).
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

export type HelperTeamSide = {
  label: string;
  clubName: string;
  logoUrl: string | null;
};

export type HelperMatchView = {
  id: string;
  status: "scheduled" | "live" | "completed" | "cancelled";
  phase: "group" | "knockout";
  homeLabel: string;
  awayLabel: string;
  homeClubName: string;
  awayClubName: string;
  homeLogoUrl: string | null;
  awayLogoUrl: string | null;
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

type HelperTeamIdentity = HelperTeamSide;

function sideIdentity(
  identities: Record<string, HelperTeamIdentity>,
  applicationId: string | null,
  externalId: string | null | undefined,
  seed: number | null | undefined,
  fallback: string,
): HelperTeamIdentity {
  if (applicationId && identities[applicationId]) return identities[applicationId];
  if (externalId && identities[externalId]) return identities[externalId];
  if (typeof seed === "number") {
    return { label: `Platz ${seed}`, clubName: `Platz ${seed}`, logoUrl: null };
  }
  return { label: fallback, clubName: fallback, logoUrl: null };
}

async function loadClubLogoMap(
  supabase: Awaited<ReturnType<typeof createClient>>,
  clubIds: string[],
) {
  const unique = [...new Set(clubIds.filter(Boolean))];
  if (unique.length === 0) {
    return new Map<string, string | null>();
  }
  const { data, error } = await supabase.rpc("club_logo_urls", {
    p_club_ids: unique,
  });
  if (error || !data) {
    return new Map<string, string | null>();
  }
  return new Map(
    (data as Array<{ id: string; logo_url: string | null }>).map((row) => [
      String(row.id),
      row.logo_url ? String(row.logo_url) : null,
    ]),
  );
}

async function loadHelperTeamIdentities(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tournamentId: string,
  slug: string,
): Promise<Record<string, HelperTeamIdentity>> {
  try {
    const [rosterResult, externalCompat] = await Promise.all([
      supabase.rpc("tournament_public_roster", { p_slug: slug }),
      selectWithOptionalDisplayNameColumns({
        label: "Helfer-Externe",
        withDisplayName: () =>
          supabase
            .from("tournament_external_teams")
            .select(HELPER_EXTERNAL_DISPLAY_COLUMNS)
            .eq("tournament_id", tournamentId),
        withoutDisplayName: () =>
          supabase
            .from("tournament_external_teams")
            .select(HELPER_EXTERNAL_BASE_COLUMNS)
            .eq("tournament_id", tournamentId),
      }),
    ]);

    if (rosterResult.error) {
      // Identities are display-only; never crash the helper board on roster errors.
      return {};
    }

    const roster = (rosterResult.data ?? []) as TournamentPublicRosterRow[];
    const externalRows = externalCompat.rows.map((row) => {
      const typed = row as typeof row & {
        display_name?: string | null;
        display_name_manual_override?: boolean | null;
        logo_url?: string | null;
        logo_manual_override?: boolean | null;
      };
      return typed;
    });

    const clubIds = [
      ...roster.map((row) => (row.club_id ? String(row.club_id) : "")),
      ...externalRows.map((row) => (row.club_id ? String(row.club_id) : "")),
    ].filter(Boolean);
    const clubLogos = await loadClubLogoMap(supabase, clubIds);

    const labels = assignTeamDisplayNames([
      ...roster.map((row) => ({
        participantId: String(row.application_id),
        clubId: row.club_id ? String(row.club_id) : null,
        clubName: row.club_name ? String(row.club_name) : null,
        teamName: row.team_name ? String(row.team_name) : null,
        override:
          row.display_name_manual_override && row.display_name
            ? String(row.display_name).trim()
            : null,
      })),
      ...externalRows.map((row) => ({
        participantId: String(row.id),
        clubId: row.club_id ? String(row.club_id) : null,
        clubName: row.club_name ? String(row.club_name) : null,
        teamName: row.team_name ? String(row.team_name) : String(row.name ?? ""),
        override:
          row.display_name_manual_override && row.display_name
            ? String(row.display_name).trim()
            : null,
      })),
    ]);

    const identities: Record<string, HelperTeamIdentity> = {};
    for (const row of roster) {
      const id = String(row.application_id);
      const clubId = row.club_id ? String(row.club_id) : null;
      const clubName = row.club_name ? String(row.club_name) : labels[id] ?? "Heim";
      // tournament_public_roster already embeds the preferred club/application logo.
      identities[id] = {
        label: labels[id] ?? clubName,
        clubName,
        logoUrl: resolveParticipantLogoUrl({
          hubClubLogoUrl: clubId ? clubLogos.get(clubId) ?? null : null,
          storedLogoUrl: row.logo_url ? String(row.logo_url) : null,
        }),
      };
    }
    for (const row of externalRows) {
      const id = String(row.id);
      const clubId = row.club_id ? String(row.club_id) : null;
      const clubName =
        row.club_name ? String(row.club_name) : labels[id] ?? String(row.name ?? "Gast");
      identities[id] = {
        label: labels[id] ?? clubName,
        clubName,
        logoUrl: resolveParticipantLogoUrl({
          hubClubLogoUrl: clubId ? clubLogos.get(clubId) ?? null : null,
          storedLogoUrl: row.logo_url ? String(row.logo_url) : null,
        }),
      };
    }
    return identities;
  } catch {
    return {};
  }
}

/** Field-scoped view for a validated helper session. Public reads + session RPC. */
export async function loadHelperFieldView(
  context: HelperContext,
): Promise<HelperFieldView | null> {
  // Public client: matches production GRANTs (anon/authenticated), not service_role.
  const supabase = await createClient();

  const [tournamentResult, fieldResult, matchesResult] = await Promise.all([
    supabase
      .from("tournaments")
      .select("id, name, slug, age_group, play_format, competition_format")
      .eq("id", context.tournamentId)
      .maybeSingle(),
    supabase
      .from("tournament_fields")
      .select("id, name")
      .eq("id", context.fieldId)
      .eq("tournament_id", context.tournamentId)
      .maybeSingle(),
    supabase
      .from("tournament_matches")
      .select("*")
      .eq("tournament_id", context.tournamentId)
      .eq("field_id", context.fieldId)
      .order("scheduled_at", { ascending: true, nullsFirst: false })
      .order("sort_order", { ascending: true }),
  ]);

  if (
    tournamentResult.error ||
    fieldResult.error ||
    !tournamentResult.data ||
    !fieldResult.data ||
    matchesResult.error
  ) {
    return null;
  }

  const slug = String(tournamentResult.data.slug ?? "");
  const identities = slug
    ? await loadHelperTeamIdentities(supabase, context.tournamentId, slug)
    : {};

  const matches = ((matchesResult.data ?? []) as TournamentMatchRow[]).map(
    (row): HelperMatchView => {
      const home = sideIdentity(
        identities,
        row.home_application_id,
        row.home_external_team_id,
        row.home_seed,
        "Heim",
      );
      const away = sideIdentity(
        identities,
        row.away_application_id,
        row.away_external_team_id,
        row.away_seed,
        "Gast",
      );
      return {
        id: row.id,
        status: asStatus(row.status),
        phase: asPhase(row.phase),
        homeLabel: home.label,
        awayLabel: away.label,
        homeClubName: home.clubName,
        awayClubName: away.clubName,
        homeLogoUrl: home.logoUrl,
        awayLogoUrl: away.logoUrl,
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
      };
    },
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
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .select("age_group, play_format, competition_format")
    .eq("id", tournamentId)
    .maybeSingle();
  if (error || !data) {
    return false;
  }
  return scoringEnabledFromTournamentRow(data);
}
