import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import { readHelperSessionHash } from "@/lib/control/helper-session";
import {
  buildHelperFieldSwitcherItems,
  helperCanAccessField,
  helperFieldIdsFromPayload,
  type HelperFieldSwitcherItem,
} from "@/lib/control/helper-field-access";
import {
  alignHelperSessionToTokenExpiry,
  loadHelperTokenAccessWindow,
} from "@/lib/control/helper-session-align";
import {
  tournamentScoringEnabled,
} from "@/lib/schedule/tournament-navigation";
import {
  parseCompetitionFormat,
  type CompetitionFormat,
} from "@/lib/schedule/competition-config";
import { normalizeExtraTimeMinutes } from "@/lib/control/extra-time";
import type { HelperProgressMatch } from "@/lib/control/helper-tournament-progress";
import { assignTeamDisplayNames } from "@/lib/schedule/team-numbering";
import { knockoutRoundLabel, type KnockoutRound } from "@/lib/schedule/knockout";
import {
  HELPER_EXTERNAL_BASE_COLUMNS,
  HELPER_EXTERNAL_DISPLAY_COLUMNS,
  selectWithOptionalDisplayNameColumns,
} from "@/lib/db/participant-display-name-compat";
import { resolveParticipantLogoUrl } from "@/lib/tournament-participants";
import { compareMatchesForScheduleOrder } from "@/lib/live/match-center";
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
  /** Primary/default granted field (BC: old clients read only this). */
  fieldId: string;
  /** All granted fields (always includes `fieldId`). */
  fieldIds: string[];
  tokenId: string;
  sessionHash: string;
  accessCreatedAt: string;
  accessExpiresAt: string;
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

  // If the short-lived session row expired while the token is still valid,
  // extend session.expires_at to the token window before resolve (cookie still
  // present). Never extends past token.expires_at; never helps revoked tokens.
  await recoverHelperSessionIfTokenStillValid(admin, sessionHash);

  const { data, error } = await admin.rpc("resolve_helper_session", {
    p_session_hash: sessionHash,
  });
  if (error || !data) {
    return { ok: false, reason: "invalid" };
  }

  const payload = data as {
    tournament_id?: string;
    field_id?: string;
    field_ids?: unknown;
    token_id?: string;
    expires_at?: string;
    token_expires_at?: string;
    token_created_at?: string;
  };
  if (!payload.tournament_id || !payload.field_id || !payload.token_id) {
    return { ok: false, reason: "invalid" };
  }
  // Multi-field access: field_ids from the RPC, else [field_id] (pre-migration DB).
  const fieldIds = helperFieldIdsFromPayload(payload);

  const access = await loadHelperTokenAccessWindow(admin, payload.token_id);
  if (access) {
    if (access.revokedAt || Date.parse(access.expiresAt) <= Date.now()) {
      return { ok: false, reason: "invalid" };
    }
    // Best-effort bind; prepared migration makes exchange authoritative when applied.
    await alignHelperSessionToTokenExpiry(admin, sessionHash, access);
    return {
      ok: true,
      context: {
        tournamentId: payload.tournament_id,
        fieldId: payload.field_id,
        fieldIds,
        tokenId: payload.token_id,
        sessionHash,
        accessCreatedAt: access.createdAt,
        accessExpiresAt: access.expiresAt,
      },
    };
  }

  // No table SELECT for service_role yet: prefer token_* fields from resolve RPC
  // (shipped by prepared migration). Else fall back to session expires_at.
  const rpcExpiresRaw = payload.token_expires_at ?? payload.expires_at;
  const rpcExpires =
    rpcExpiresRaw != null && Date.parse(String(rpcExpiresRaw)) > 0
      ? String(rpcExpiresRaw)
      : null;
  if (!rpcExpires) {
    // Resolve already succeeded — do not fail closed solely for missing UI timestamps.
    const syntheticExpires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    return {
      ok: true,
      context: {
        tournamentId: payload.tournament_id,
        fieldId: payload.field_id,
        fieldIds,
        tokenId: payload.token_id,
        sessionHash,
        accessCreatedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        accessExpiresAt: syntheticExpires,
      },
    };
  }
  const rpcCreatedRaw = payload.token_created_at;
  const rpcCreated =
    rpcCreatedRaw != null && Date.parse(String(rpcCreatedRaw)) > 0
      ? String(rpcCreatedRaw)
      : new Date(Date.parse(rpcExpires) - 12 * 60 * 60 * 1000).toISOString();

  return {
    ok: true,
    context: {
      tournamentId: payload.tournament_id,
      fieldId: payload.field_id,
      fieldIds,
      tokenId: payload.token_id,
      sessionHash,
      accessCreatedAt: rpcCreated,
      accessExpiresAt: rpcExpires,
    },
  };
}

async function recoverHelperSessionIfTokenStillValid(
  admin: SupabaseClient,
  sessionHash: string,
) {
  const { data: session } = await admin
    .from("tournament_helper_sessions")
    .select("token_id, revoked_at, expires_at")
    .eq("session_hash", sessionHash)
    .maybeSingle();
  if (!session || session.revoked_at) return;

  const access = await loadHelperTokenAccessWindow(admin, String(session.token_id));
  if (!access) return;

  await alignHelperSessionToTokenExpiry(admin, sessionHash, access);
}

export type HelperTeamSide = {
  label: string;
  clubName: string;
  logoUrl: string | null;
};

export type HelperAssignableParticipant = {
  id: string;
  kind: "application" | "external";
  label: string;
};

export type HelperMatchView = {
  id: string;
  status: "scheduled" | "live" | "completed" | "cancelled";
  phase: "group" | "knockout";
  /** KO round key when phase=knockout; null for group matches. */
  round: KnockoutRound | null;
  /** German KO round label (Viertelfinale, Halbfinale, …). */
  roundLabel: string | null;
  homeLabel: string;
  awayLabel: string;
  homeClubName: string;
  awayClubName: string;
  homeLogoUrl: string | null;
  awayLogoUrl: string | null;
  homeApplicationId: string | null;
  homeExternalTeamId: string | null;
  awayApplicationId: string | null;
  awayExternalTeamId: string | null;
  /** True when the side is a placeholder (seed / open slot), not a real team. */
  homeIsPlaceholder: boolean;
  awayIsPlaceholder: boolean;
  scheduledAt: string | null;
  durationMinutes: number;
  sortOrder: number;
  rowVersion: number;
  liveHomeScore: number | null;
  liveAwayScore: number | null;
  liveHomePenalties?: number | null;
  liveAwayPenalties?: number | null;
  officialHomeScore: number | null;
  officialAwayScore: number | null;
  pausedAt: string | null;
  actualStartedAt: string | null;
  pauseTotalSeconds: number;
  decidedBy: "regular" | "penalties";
  homePenalties: number | null;
  awayPenalties: number | null;
  /** Extra-time period; null until started (or until the prepared SQL is applied). */
  extraTimeStartedAt: string | null;
  extraTimeMinutes: number | null;
  extraTimePauseBaseSeconds: number | null;
};

export type HelperFieldView = {
  tournamentId: string;
  tournamentName: string;
  /** Field this view is scoped to (one of the token's granted fields). */
  fieldId: string;
  fieldName: string;
  /**
   * Granted fields with names + live/paused badge. Only populated when the access
   * grants more than one field (single-field access: empty → no picker).
   */
  grantedFields: HelperFieldSwitcherItem[];
  /** Configured competition mode (display labels only; never mutates data). */
  competitionFormat: CompetitionFormat | null;
  scoringEnabled: boolean;
  /** Server timestamp at load time (Release 7.1C countdown base). */
  serverNowIso: string;
  /** Absolute helper-token window (admin-chosen); countdown source of truth. */
  accessCreatedAt: string;
  accessExpiresAt: string;
  /**
   * Tournament extra-time minutes for KO draws. null = disabled, Bambini, or
   * `tournaments.extra_time_minutes` not present (prepared SQL not applied).
   */
  extraTimeMinutes: number | null;
  /** Confirmed tournament teams a helper may assign onto empty KO slots. */
  assignableParticipants: HelperAssignableParticipant[];
  matches: HelperMatchView[];
  /** Status-only rows for every match of the tournament (Gesamtturnier progress). */
  tournamentMatches: HelperProgressMatch[];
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

type HelperSideResolved = HelperTeamIdentity & { isPlaceholder: boolean };

function sideIdentity(
  identities: Record<string, HelperTeamIdentity>,
  applicationId: string | null,
  externalId: string | null | undefined,
  seed: number | null | undefined,
  feederLabel: string | null,
): HelperSideResolved {
  if (applicationId && identities[applicationId]) {
    return { ...identities[applicationId], isPlaceholder: false };
  }
  if (externalId && identities[externalId]) {
    return { ...identities[externalId], isPlaceholder: false };
  }
  if (typeof seed === "number") {
    return {
      label: `Platz ${seed}`,
      clubName: `Platz ${seed}`,
      logoUrl: null,
      isPlaceholder: true,
    };
  }
  if (feederLabel) {
    return {
      label: feederLabel,
      clubName: feederLabel,
      logoUrl: null,
      isPlaceholder: true,
    };
  }
  return {
    label: "steht noch nicht fest",
    clubName: "steht noch nicht fest",
    logoUrl: null,
    isPlaceholder: true,
  };
}

function asKnockoutRound(value: string | null | undefined): KnockoutRound | null {
  if (
    value === "round-of-16" ||
    value === "quarterfinal" ||
    value === "semifinal" ||
    value === "third-place" ||
    value === "final" ||
    value === "placement-5" ||
    value === "placement-7"
  ) {
    return value;
  }
  return null;
}

const ROUND_ABBREV: Partial<Record<KnockoutRound, string>> = {
  "round-of-16": "AF",
  quarterfinal: "VF",
  semifinal: "HF",
  final: "Finale",
  "third-place": "Pl. 3",
  "placement-5": "Pl. 5/6",
  "placement-7": "Pl. 7/8",
};

type FeederRow = {
  id: string;
  round: KnockoutRound | null;
  sort_order: number;
  next_match_id: string | null;
  next_match_slot: string | null;
  loser_next_match_id: string | null;
  loser_next_match_slot: string | null;
};

function buildFeederLabels(rows: FeederRow[]): Map<string, { home: string | null; away: string | null }> {
  const byRound = new Map<KnockoutRound, FeederRow[]>();
  for (const row of rows) {
    if (!row.round) continue;
    const list = byRound.get(row.round) ?? [];
    list.push(row);
    byRound.set(row.round, list);
  }
  for (const list of byRound.values()) {
    list.sort((a, b) => a.sort_order - b.sort_order);
  }

  const indexInRound = new Map<string, number>();
  for (const list of byRound.values()) {
    list.forEach((row, index) => indexInRound.set(row.id, index + 1));
  }

  const labels = new Map<string, { home: string | null; away: string | null }>();
  const ensure = (matchId: string) => {
    const current = labels.get(matchId) ?? { home: null, away: null };
    labels.set(matchId, current);
    return current;
  };

  for (const row of rows) {
    if (!row.round) continue;
    const abbrev = ROUND_ABBREV[row.round] ?? knockoutRoundLabel[row.round];
    const idx = indexInRound.get(row.id) ?? 1;
    const winnerLabel = row.round === "final" ? "Sieger Finale" : `Sieger ${abbrev} ${idx}`;
    const loserLabel = row.round === "final" ? "Verlierer Finale" : `Verlierer ${abbrev} ${idx}`;

    if (row.next_match_id) {
      const target = ensure(row.next_match_id);
      if (row.next_match_slot === "away") target.away = winnerLabel;
      else target.home = winnerLabel;
    }
    if (row.loser_next_match_id) {
      const target = ensure(row.loser_next_match_id);
      if (row.loser_next_match_slot === "away") target.away = loserLabel;
      else target.home = loserLabel;
    }
  }
  return labels;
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
): Promise<{
  identities: Record<string, HelperTeamIdentity>;
  assignable: HelperAssignableParticipant[];
}> {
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
      return { identities: {}, assignable: [] };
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
    const assignable: HelperAssignableParticipant[] = [
      ...roster.map((row) => {
        const id = String(row.application_id);
        return {
          id,
          kind: "application" as const,
          label: identities[id]?.label ?? String(row.club_name ?? "Mannschaft"),
        };
      }),
      ...externalRows.map((row) => {
        const id = String(row.id);
        return {
          id,
          kind: "external" as const,
          label: identities[id]?.label ?? String(row.name ?? "Gast"),
        };
      }),
    ];
    return { identities, assignable };
  } catch {
    return { identities: {}, assignable: [] };
  }
}

/** Field-scoped view for a validated helper session. Public reads + session RPC. */
/**
 * `viewFieldId` selects which granted field to show (multi-field access). It must
 * be one of `context.fieldIds`; omitted → the primary field. Read-only: never
 * touches the session, token or any match.
 */
export async function loadHelperFieldView(
  context: HelperContext,
  viewFieldId?: string,
): Promise<HelperFieldView | null> {
  const fieldId = viewFieldId ?? context.fieldId;
  if (!helperCanAccessField(context.fieldIds, fieldId)) {
    return null;
  }

  // Public client: matches production GRANTs (anon/authenticated), not service_role.
  const supabase = await createClient();

  const [
    tournamentResult,
    fieldResult,
    matchesResult,
    tournamentMatchesResult,
    extraTimeResult,
    grantedFieldsResult,
  ] = await Promise.all([
      supabase
        .from("tournaments")
        .select("id, name, slug, age_group, play_format, competition_format")
        .eq("id", context.tournamentId)
        .maybeSingle(),
      supabase
        .from("tournament_fields")
        .select("id, name")
        .eq("id", fieldId)
        .eq("tournament_id", context.tournamentId)
        .maybeSingle(),
      supabase
        .from("tournament_matches")
        .select("*")
        .eq("tournament_id", context.tournamentId)
        .eq("field_id", fieldId)
        .order("scheduled_at", { ascending: true, nullsFirst: false })
        .order("sort_order", { ascending: true }),
      // Same public SELECT as before (was KO-only); now all phases so the
      // board can show Gesamtturnier progress without extra grants or polls.
      supabase
        .from("tournament_matches")
        .select(
          "id, field_id, phase, status, round, sort_order, next_match_id, next_match_slot, loser_next_match_id, loser_next_match_slot, paused_at, actual_started_at, duration_minutes, pause_total_seconds",
        )
        .eq("tournament_id", context.tournamentId),
      // Column exists only after the prepared extra-time SQL is applied; an
      // error here simply means "extra time not configured".
      supabase
        .from("tournaments")
        .select("extra_time_minutes")
        .eq("id", context.tournamentId)
        .maybeSingle(),
      // Names of all granted fields for the picker (multi-field access only).
      context.fieldIds.length > 1
        ? supabase
            .from("tournament_fields")
            .select("id, name")
            .eq("tournament_id", context.tournamentId)
            .in("id", context.fieldIds)
        : Promise.resolve(null),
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
  const loadedIdentities = slug
    ? await loadHelperTeamIdentities(supabase, context.tournamentId, slug)
    : { identities: {}, assignable: [] };
  const identities = loadedIdentities.identities;

  type TournamentMatchStatusRow = {
    id: string;
    field_id: string | null;
    phase: string | null;
    status: string;
    round: string | null;
    sort_order: number | null;
    next_match_id: string | null;
    next_match_slot: string | null;
    loser_next_match_id: string | null;
    loser_next_match_slot: string | null;
    paused_at: string | null;
    actual_started_at: string | null;
    duration_minutes: number | null;
    pause_total_seconds: number | null;
  };
  const tournamentRows = (tournamentMatchesResult.data ?? []) as TournamentMatchStatusRow[];

  const feederRows: FeederRow[] = tournamentRows
    .filter((row) => row.phase === "knockout")
    .map((row) => ({
      id: String(row.id),
      round: asKnockoutRound(row.round ? String(row.round) : null),
      sort_order: Number(row.sort_order ?? 0),
      next_match_id: row.next_match_id ? String(row.next_match_id) : null,
      next_match_slot: row.next_match_slot ? String(row.next_match_slot) : null,
      loser_next_match_id: row.loser_next_match_id
        ? String(row.loser_next_match_id)
        : null,
      loser_next_match_slot: row.loser_next_match_slot
        ? String(row.loser_next_match_slot)
        : null,
    }));
  const feederLabels = buildFeederLabels(feederRows);

  const tournamentMatches: HelperProgressMatch[] = tournamentRows.map((row) => ({
    id: String(row.id),
    fieldId: row.field_id ? String(row.field_id) : null,
    status: String(row.status),
    pausedAt: row.paused_at ?? null,
    actualStartedAt: row.actual_started_at ?? null,
    durationMinutes: Number(row.duration_minutes ?? 0),
    pauseTotalSeconds: Number(row.pause_total_seconds ?? 0),
  }));

  const grantedNames = new Map<string, string>();
  for (const row of (grantedFieldsResult?.data ?? []) as Array<{
    id: string;
    name: string;
  }>) {
    grantedNames.set(String(row.id), String(row.name));
  }
  const grantedFields: HelperFieldSwitcherItem[] =
    context.fieldIds.length > 1
      ? buildHelperFieldSwitcherItems({
          fieldIds: context.fieldIds,
          names: grantedNames,
          matches: tournamentMatches,
        })
      : [];

  const scoringEnabled = scoringEnabledFromTournamentRow(tournamentResult.data);
  const competitionFormatParsed = parseCompetitionFormat(
    (tournamentResult.data as { competition_format?: string | null }).competition_format ??
      null,
  );
  const competitionFormat = competitionFormatParsed.ok
    ? competitionFormatParsed.format
    : null;
  const extraTimeMinutes =
    scoringEnabled && !extraTimeResult.error
      ? normalizeExtraTimeMinutes(
          (extraTimeResult.data as { extra_time_minutes?: unknown } | null)
            ?.extra_time_minutes,
        )
      : null;

  const matches = ((matchesResult.data ?? []) as TournamentMatchRow[])
    .map((row): HelperMatchView => {
      const round = asKnockoutRound(row.round);
      const feeders = feederLabels.get(row.id);
      const home = sideIdentity(
        identities,
        row.home_application_id,
        row.home_external_team_id,
        row.home_seed,
        feeders?.home ?? null,
      );
      const away = sideIdentity(
        identities,
        row.away_application_id,
        row.away_external_team_id,
        row.away_seed,
        feeders?.away ?? null,
      );
      return {
        id: row.id,
        status: asStatus(row.status),
        phase: asPhase(row.phase),
        round,
        roundLabel: round ? knockoutRoundLabel[round] : null,
        homeLabel: home.label,
        awayLabel: away.label,
        homeClubName: home.clubName,
        awayClubName: away.clubName,
        homeLogoUrl: home.logoUrl,
        awayLogoUrl: away.logoUrl,
        homeApplicationId: row.home_application_id,
        homeExternalTeamId: row.home_external_team_id ?? null,
        awayApplicationId: row.away_application_id,
        awayExternalTeamId: row.away_external_team_id ?? null,
        homeIsPlaceholder: home.isPlaceholder,
        awayIsPlaceholder: away.isPlaceholder,
        scheduledAt: row.scheduled_at,
        durationMinutes: row.duration_minutes,
        sortOrder: row.sort_order,
        rowVersion: row.row_version ?? 1,
        liveHomeScore: row.live_home_score ?? null,
        liveAwayScore: row.live_away_score ?? null,
        liveHomePenalties: row.live_home_penalties ?? null,
        liveAwayPenalties: row.live_away_penalties ?? null,
        officialHomeScore: row.home_score,
        officialAwayScore: row.away_score,
        pausedAt: row.paused_at ?? null,
        actualStartedAt: row.actual_started_at ?? null,
        pauseTotalSeconds: row.pause_total_seconds ?? 0,
        decidedBy: row.decided_by === "penalties" ? "penalties" : "regular",
        homePenalties:
          typeof row.home_penalties === "number" ? row.home_penalties : null,
        awayPenalties:
          typeof row.away_penalties === "number" ? row.away_penalties : null,
        extraTimeStartedAt: row.extra_time_started_at ?? null,
        extraTimeMinutes:
          typeof row.extra_time_minutes === "number" ? row.extra_time_minutes : null,
        extraTimePauseBaseSeconds:
          typeof row.extra_time_pause_base_seconds === "number"
            ? row.extra_time_pause_base_seconds
            : null,
      };
    })
    .sort(compareMatchesForScheduleOrder);

  return {
    tournamentId: context.tournamentId,
    tournamentName: String(tournamentResult.data.name),
    fieldId,
    fieldName: String(fieldResult.data.name),
    grantedFields,
    competitionFormat,
    scoringEnabled,
    serverNowIso: new Date().toISOString(),
    accessCreatedAt: context.accessCreatedAt,
    accessExpiresAt: context.accessExpiresAt,
    extraTimeMinutes,
    assignableParticipants: loadedIdentities.assignable,
    matches,
    tournamentMatches,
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
