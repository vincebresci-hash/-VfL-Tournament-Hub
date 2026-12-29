"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireResultsManage, requireScheduleManage } from "@/lib/rbac/action-access";
import { requireEditableTournament } from "@/lib/db/require-editable-tournament";
import { toUserFacingDbError } from "@/lib/db/errors";
import { readStoredLeagueScheduleConfig } from "@/lib/db/league-config-read";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { getTournamentParticipants } from "@/lib/db/tournament-participants-queries";
import {
  emptyScheduleParticipantRef,
  matchSideDbColumns,
  resolveScheduleParticipantRef,
  type ScheduleParticipantRef,
} from "@/lib/schedule/admin";
import { addMinutes, datetimeLocalToIso } from "@/lib/schedule/datetime";
import {
  hasDuplicateTeamInRound,
  knockoutSideRef,
  propagateKnockoutTeams,
  resolveKnockoutOutcome,
  type KnockoutFormat,
  type KnockoutOptions,
} from "@/lib/schedule/knockout";
import {
  buildKnockoutTimetable,
  findKnockoutFieldConflicts,
  knockoutStartFromLeagueEnd,
  resolveKnockoutFields,
} from "@/lib/schedule/knockout-timetable";
import { buildLeagueQualificationPreview } from "@/lib/schedule/league-knockout-preview";
import { buildKnockoutQualificationPreview } from "@/lib/schedule/knockout-preview";
import { buildChampionsLeagueKnockoutSeedPlan } from "@/lib/schedule/league-knockout-persistence";
import { fillChampionsLeagueKnockoutQualifiers } from "@/lib/db/knockout-qualifier-fill";
import {
  isTournamentCompletionEligible,
  resolveTournamentCompletionMode,
  planReopenTournamentLifecycle,
  syncLifecycleAfterKnockoutPersisted,
  syncLifecycleAfterKnockoutRemoved,
} from "@/lib/db/tournament-lifecycle";
import type { Json } from "@/lib/supabase/database";
import type { AdminTournamentRecord } from "@/types/admin";
import type { DecidedBy, TournamentMatchRecord } from "@/types/schedule";

function revalidateStage(tournament: Pick<AdminTournamentRecord, "id" | "slug">) {
  revalidatePath("/admin");
  revalidatePath("/admin/turniere");
  revalidatePath(`/admin/turniere/${tournament.id}`);
  revalidatePath(`/admin/turniere/${tournament.id}/gruppen`);
  revalidatePath(`/admin/turniere/${tournament.id}/spielplan`);
  revalidatePath(`/admin/turniere/${tournament.id}/ergebnisse`);
  revalidatePath(`/admin/turniere/${tournament.id}/ko-runde`);
  revalidatePath(`/admin/turniere/${tournament.id}/bearbeiten`);
  revalidatePath(`/turniere/${tournament.slug}`);
  revalidatePath("/turniere");
  revalidatePath("/", "layout");
}

async function loadTournament(tournamentId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .select(
      "id, slug, date, start_time, match_duration_minutes, break_minutes, minimum_rest_minutes, lunch_break_start, lunch_break_end, status, competition_format, age_group, play_format",
    )
    .eq("id", tournamentId)
    .maybeSingle();

  if (error || !data) {
    return {
      tournament: null,
      error: toUserFacingDbError("Das Turnier wurde nicht gefunden.", error),
    };
  }

  return { tournament: data, error: null };
}

function parseScore(value: string) {
  const trimmed = value.trim();
  if (!/^\d{1,3}$/.test(trimmed)) {
    return null;
  }

  return Number(trimmed);
}

function participantRefFromStage(
  participantId: string | null,
  refs: Record<string, ScheduleParticipantRef>,
): ScheduleParticipantRef | null {
  if (!participantId) {
    return emptyScheduleParticipantRef();
  }
  return refs[participantId] ?? null;
}

export async function generateKnockoutAction(
  tournamentId: string,
  input: {
    format: KnockoutFormat;
    /** Ordered Endrunde field IDs; omit/empty = all tournament fields in sort order. */
    fieldIds?: string[];
    includeThirdPlace: boolean;
    includePlacement5: boolean;
    includePlacement7: boolean;
    forceIncomplete: boolean;
    startAt: string;
  },
): Promise<{ error: string | null; notice: string | null }> {
  const access = await requireResultsManage();
  if (access.error) {
    return { error: access.error, notice: null };
  }

  const loaded = await loadTournament(tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, notice: null };
  }

  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return { error: editable.error, notice: null };
  }

  const stage = await getAdminTournamentStage(tournamentId);
  const options: KnockoutOptions = {
    format: input.format,
    includeThirdPlace: input.includeThirdPlace,
    includePlacement5: input.format === 8 && input.includePlacement5,
    includePlacement7: input.format === 8 && input.includePlacement7,
  };
  const leagueConfig = await readStoredLeagueScheduleConfig(tournamentId);
  if (leagueConfig.status === "error") {
    return { error: leagueConfig.message, notice: null };
  }
  const championsLeague =
    leagueConfig.status === "ok" && leagueConfig.competitionFormat === "champions-league";

  let progress: { complete: boolean; expected: number; completed: number };
  let plan: { matches: ReturnType<typeof buildKnockoutQualificationPreview>["plan"]["matches"]; error: string | null };

  if (championsLeague) {
    if (input.forceIncomplete) {
      return {
        error: "Eine vorläufige Ligatabelle wird nicht als K.-o.-Ergebnis übernommen.",
        notice: null,
      };
    }
    if (leagueConfig.knockoutCutoff !== input.format || leagueConfig.leagueMatchesPerTeam == null) {
      return {
        error: "Das K.-o.-Format muss der gespeicherten Ligaqualifikation entsprechen.",
        notice: null,
      };
    }
    if (stage.groups.length !== 1) {
      return {
        error: "Champions League braucht genau eine Ligagruppe.",
        notice: null,
      };
    }
    const leagueGroup = stage.groups[0]!;
    const leaguePreview = buildLeagueQualificationPreview({
      groupId: leagueGroup.id,
      memberIds: stage.memberIdsByGroupId[leagueGroup.id] ?? [],
      matches: stage.matches,
      matchesPerTeam: leagueConfig.leagueMatchesPerTeam,
      knockoutCutoff: leagueConfig.knockoutCutoff,
      options,
    });
    if (leaguePreview.provisional || !leaguePreview.progress.complete) {
      return {
        error: "Die Ligaphase ist noch nicht vollständig abgeschlossen.",
        notice: null,
      };
    }
    progress = leaguePreview.progress;
    plan = leaguePreview.plan;
  } else {
    const expectedGroups = input.format === 4 ? 2 : 4;
    if (stage.groups.length !== expectedGroups) {
      return {
        error: `Für ${input.format} Teams werden genau ${expectedGroups} Gruppen benötigt.`,
        notice: null,
      };
    }
    // C6-G D1: shared pure completeness → standings → qualify → plan composition.
    const preview = buildKnockoutQualificationPreview({
      groups: stage.groups,
      memberIdsByGroupId: stage.memberIdsByGroupId,
      matches: stage.matches,
      options,
    });
    progress = preview.progress;
    plan = preview.plan;
  }
  if (!progress.complete && !input.forceIncomplete) {
    return {
      error: "Die Gruppenphase ist noch nicht vollständig abgeschlossen.",
      notice: null,
    };
  }

  if (plan.error) {
    return { error: plan.error, notice: null };
  }

  const resolvedFields = resolveKnockoutFields(stage.fields, input.fieldIds);
  if (resolvedFields.error || resolvedFields.fields.length === 0) {
    return {
      error: resolvedFields.error ?? "Bitte zuerst mindestens ein Spielfeld anlegen.",
      notice: null,
    };
  }
  const fields = resolvedFields.fields;

  const seededSides: Array<{ key: string; home: ScheduleParticipantRef; away: ScheduleParticipantRef }> = [];
  for (const match of plan.matches) {
    const home = participantRefFromStage(match.homeId, stage.participantRefById);
    const away = participantRefFromStage(match.awayId, stage.participantRefById);
    if ((match.homeId && !home) || (match.awayId && !away)) {
      return {
        error: "Ein qualifiziertes Team konnte keinem gültigen Teilnehmer zugeordnet werden.",
        notice: null,
      };
    }
    seededSides.push({
      key: match.key,
      home: home ?? emptyScheduleParticipantRef(),
      away: away ?? emptyScheduleParticipantRef(),
    });
  }
  const sideByKey = Object.fromEntries(seededSides.map((entry) => [entry.key, entry]));

  if (
    hasDuplicateTeamInRound(
      plan.matches.map((match) => {
        const sides = sideByKey[match.key];
        return {
          round: match.round,
          homeApplicationId: sides?.home.applicationId ?? null,
          awayApplicationId: sides?.away.applicationId ?? null,
          homeExternalTeamId: sides?.home.externalTeamId ?? null,
          awayExternalTeamId: sides?.away.externalTeamId ?? null,
        };
      }),
    )
  ) {
    return { error: "Ein Team würde in derselben KO-Runde doppelt spielen.", notice: null };
  }

  const ids = Object.fromEntries(plan.matches.map((match) => [match.key, crypto.randomUUID()]));
  const duration = loaded.tournament.match_duration_minutes ?? 12;
  const rest = loaded.tournament.minimum_rest_minutes ?? 15;
  const breakMinutes = loaded.tournament.break_minutes ?? 3;

  const groupTimes = stage.matches
    .filter((match) => match.phase !== "knockout" && match.scheduledAt)
    .map((match) => addMinutes(new Date(match.scheduledAt as string), match.durationMinutes).getTime());
  // §H: start the knockout one phase-transition gap after the last league match
  // ends (changeover, or minimum rest if larger) — never dropping the changeover.
  const defaultStart = groupTimes.length
    ? knockoutStartFromLeagueEnd(Math.max(...groupTimes), {
        breakMinutes,
        minimumRestMinutes: rest,
      })
    : new Date();
  const start = input.startAt ? new Date(datetimeLocalToIso(input.startAt) ?? defaultStart) : defaultStart;

  const knockoutTimetable = buildKnockoutTimetable(plan.matches, fields, {
    start,
    durationMinutes: duration,
    breakMinutes,
    minimumRestMinutes: rest,
  });
  if (knockoutTimetable.matches.length !== plan.matches.length) {
    return {
      error:
        knockoutTimetable.warnings[0] ??
        "Die Endrunde konnte nicht vollständig mit Anstoßzeiten und Spielfeldern geplant werden.",
      notice: null,
    };
  }
  const scheduled = new Map(
    knockoutTimetable.matches.map((match) => [
      match.key,
      { fieldId: match.fieldId, scheduledAt: match.scheduledAt },
    ]),
  );

  const supabase = await createClient();
  const { error: deleteError } = await supabase
    .from("tournament_matches")
    .delete()
    .eq("tournament_id", tournamentId)
    .eq("phase", "knockout");

  if (deleteError) {
    return {
      error: toUserFacingDbError("Bestehende KO-Spiele konnten nicht ersetzt werden.", deleteError),
      notice: null,
    };
  }

  const rows = plan.matches.map((match) => {
    const time = scheduled.get(match.key);
    const sides = sideByKey[match.key];
    const home = sides?.home ?? emptyScheduleParticipantRef();
    const away = sides?.away ?? emptyScheduleParticipantRef();
    return {
      id: ids[match.key],
      tournament_id: tournamentId,
      group_id: null,
      field_id: time?.fieldId ?? fields[0]?.id ?? null,
      ...matchSideDbColumns("home", home),
      ...matchSideDbColumns("away", away),
      scheduled_at: time?.scheduledAt.toISOString() ?? null,
      duration_minutes: duration,
      status: "scheduled" as const,
      phase: "knockout" as const,
      round: match.round,
      sort_order: match.sortOrder,
      decided_by: "regular" as const,
    };
  });

  const { error: insertError } = await supabase.from("tournament_matches").insert(rows);
  if (insertError) {
    return {
      error: toUserFacingDbError("Die KO-Runde konnte nicht erzeugt werden.", insertError),
      notice: null,
    };
  }

  const links = plan.matches.flatMap((match) => {
    const id = ids[match.key];
    if (!id) {
      return [];
    }
    return [{
      id,
      next_match_id: match.nextKey ? ids[match.nextKey] ?? null : null,
      next_match_slot: match.nextSlot,
      loser_next_match_id: match.loserNextKey ? ids[match.loserNextKey] ?? null : null,
      loser_next_match_slot: match.loserNextSlot,
    }];
  });

  for (const link of links) {
    const { error } = await supabase
      .from("tournament_matches")
      .update({
        next_match_id: link.next_match_id,
        next_match_slot: link.next_match_slot,
        loser_next_match_id: link.loser_next_match_id,
        loser_next_match_slot: link.loser_next_match_slot,
      })
      .eq("id", link.id)
      .eq("tournament_id", tournamentId);
    if (error) {
      return {
        error: toUserFacingDbError("Die KO-Verknüpfungen konnten nicht gespeichert werden.", error),
        notice: null,
      };
    }
  }

  // C6-H D2: promote lifecycle only after authoritative KO persistence succeeded.
  const lifecycleSync = await syncLifecycleAfterKnockoutPersisted(tournamentId);
  if (lifecycleSync.error) {
    return { error: lifecycleSync.error, notice: null };
  }

  revalidateStage(loaded.tournament);
  const notice = progress.complete
    ? `${plan.matches.length} KO-Spiele erzeugt.`
    : `${plan.matches.length} KO-Spiele erzeugt. Die Gruppenphase war noch nicht vollständig.`;
  return { error: null, notice };
}

/**
 * CL Release 6.1 §E — plan and persist the FULL knockout bracket before any
 * league game is played. First-round slots store the league rank they will be
 * filled from (home_seed / away_seed) with NULL participants; later rounds use
 * the winner/loser links. Kick-off times and fields are planned immediately.
 * Idempotent: replaces an existing resultless bracket, never a played one. If
 * the league is already complete, the real teams are inserted at once.
 */
export async function saveChampionsLeagueKnockoutPlanAction(
  tournamentId: string,
  input: {
    includeThirdPlace: boolean;
    includePlacement5: boolean;
    includePlacement7: boolean;
    startAt: string;
    /** Ordered Endrunde field IDs; omit/empty = all tournament fields in sort order. */
    fieldIds?: string[];
  },
): Promise<{ error: string | null; notice: string | null }> {
  const access = await requireScheduleManage();
  if (access.error) {
    return { error: access.error, notice: null };
  }

  const loaded = await loadTournament(tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, notice: null };
  }

  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return { error: editable.error, notice: null };
  }

  const leagueConfig = await readStoredLeagueScheduleConfig(tournamentId);
  if (leagueConfig.status === "error") {
    return { error: leagueConfig.message, notice: null };
  }
  if (
    leagueConfig.status !== "ok" ||
    leagueConfig.competitionFormat !== "champions-league" ||
    leagueConfig.knockoutCutoff == null
  ) {
    return {
      error: "Die Endrunden-Vorplanung steht nur für gespeicherte Champions-League-Turniere zur Verfügung.",
      notice: null,
    };
  }

  const stage = await getAdminTournamentStage(tournamentId);
  const resolvedFields = resolveKnockoutFields(stage.fields, input.fieldIds);
  if (resolvedFields.error || resolvedFields.fields.length === 0) {
    return {
      error: resolvedFields.error ?? "Bitte zuerst mindestens ein Spielfeld anlegen.",
      notice: null,
    };
  }
  const fields = resolvedFields.fields;

  // Never overwrite a knockout round that already carries results.
  const knockoutMatches = stage.matches.filter((match) => match.phase === "knockout");
  const playedKnockout = knockoutMatches.some(
    (match) => match.status === "completed" || match.homeScore != null || match.awayScore != null,
  );
  if (playedKnockout) {
    return {
      error: "Es gibt bereits gespielte Endrundenspiele. Die Endrunde wird nicht neu geplant.",
      notice: null,
    };
  }

  const options: KnockoutOptions = {
    format: leagueConfig.knockoutCutoff,
    includeThirdPlace: input.includeThirdPlace,
    includePlacement5: leagueConfig.knockoutCutoff === 8 && input.includePlacement5,
    includePlacement7: leagueConfig.knockoutCutoff === 8 && input.includePlacement7,
  };
  const seedPlan = buildChampionsLeagueKnockoutSeedPlan(options);
  if (seedPlan.error) {
    return { error: seedPlan.error, notice: null };
  }

  const duration = loaded.tournament.match_duration_minutes ?? 12;
  const rest = loaded.tournament.minimum_rest_minutes ?? 15;
  const breakMinutes = loaded.tournament.break_minutes ?? 3;
  const leagueEndTimes = stage.matches
    .filter((match) => match.phase !== "knockout" && match.scheduledAt)
    .map((match) => addMinutes(new Date(match.scheduledAt as string), match.durationMinutes).getTime());
  // §H: see above — the changeover is always honoured at the league→KO boundary.
  const defaultStart = leagueEndTimes.length
    ? knockoutStartFromLeagueEnd(Math.max(...leagueEndTimes), {
        breakMinutes,
        minimumRestMinutes: rest,
      })
    : new Date();
  const start = input.startAt
    ? new Date(datetimeLocalToIso(input.startAt) ?? defaultStart)
    : defaultStart;

  const timetable = buildKnockoutTimetable(
    seedPlan.rows.map((row) => ({ key: row.key, round: row.round, homeId: null, awayId: null })),
    fields,
    { start, durationMinutes: duration, breakMinutes, minimumRestMinutes: rest },
  );
  if (timetable.matches.length !== seedPlan.rows.length) {
    return {
      error:
        timetable.warnings[0] ??
        "Die Endrunde konnte nicht vollständig mit Anstoßzeiten und Spielfeldern geplant werden.",
      notice: null,
    };
  }
  const scheduled = new Map(
    timetable.matches.map((match) => [match.key, { fieldId: match.fieldId, scheduledAt: match.scheduledAt }]),
  );

  const supabase = await createClient();
  // CL Release 6.1 §6: persist the whole bracket atomically via the SECURITY
  // DEFINER RPC (row lock + optimistic concurrency + transactional replace).
  // Any failure rolls back fully; the existing end round is preserved.
  const planMatches = seedPlan.rows.map((row) => {
    const time = scheduled.get(row.key);
    return {
      key: row.key,
      round: row.round,
      homeSeed: row.homeSeed,
      awaySeed: row.awaySeed,
      fieldId: time?.fieldId ?? fields[0]?.id ?? null,
      scheduledAt: time?.scheduledAt.toISOString() ?? null,
      durationMinutes: duration,
      sortOrder: row.sortOrder,
      nextKey: row.nextKey,
      nextSlot: row.nextSlot,
      loserNextKey: row.loserNextKey,
      loserNextSlot: row.loserNextSlot,
    };
  });

  const current = await supabase
    .from("tournaments")
    .select("updated_at")
    .eq("id", tournamentId)
    .maybeSingle();
  const expectedUpdatedAt = (current.data?.updated_at as string | undefined) ?? null;

  const applied = await supabase.rpc("apply_champions_league_knockout_plan", {
    p_tournament_id: tournamentId,
    p_expected_updated_at: expectedUpdatedAt,
    p_matches: planMatches as unknown as Json,
  });
  if (applied.error) {
    const message = (applied.error.message ?? "").toLowerCase();
    if (applied.error.code === "PGRST202" || message.includes("apply_champions_league_knockout_plan")) {
      return {
        error: "Die atomare Endrunden-Speicherung ist in der Datenbank noch nicht vorhanden. Es wurde nichts gespeichert.",
        notice: null,
      };
    }
    return {
      error: toUserFacingDbError("Die Endrunde konnte nicht gespeichert werden.", applied.error),
      notice: null,
    };
  }
  const payload = (applied.data ?? {}) as { status?: string; error?: string | null };
  if (payload.status !== "success") {
    return {
      error: payload.error ?? "Die Endrunde konnte nicht gespeichert werden.",
      notice: null,
    };
  }

  // If the league already finished, insert the qualified teams immediately.
  const fill = await fillChampionsLeagueKnockoutQualifiers(tournamentId);
  if (fill.error) {
    return { error: fill.error, notice: null };
  }

  revalidateStage(loaded.tournament);
  const suffix = fill.filled > 0 ? ` ${fill.filled} qualifizierte Plätze wurden bereits eingesetzt.` : "";
  return {
    error: null,
    notice: `${planMatches.length} Endrundenspiele mit Platzhaltern geplant und gespeichert.${suffix}`,
  };
}

/**
 * CL Release 6.1 §E — explicitly insert the qualified teams into the planned
 * placeholders (authorized entry point; the fill core itself is reused by the
 * plan save and by the league result path).
 */
export async function fillChampionsLeagueKnockoutQualifiersAction(
  tournamentId: string,
): Promise<{ error: string | null; notice: string | null }> {
  const access = await requireResultsManage();
  if (access.error) {
    return { error: access.error, notice: null };
  }
  const loaded = await loadTournament(tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error, notice: null };
  }
  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return { error: editable.error, notice: null };
  }
  const fill = await fillChampionsLeagueKnockoutQualifiers(tournamentId);
  if (fill.error) {
    return { error: fill.error, notice: null };
  }
  revalidateStage(loaded.tournament);
  return {
    error: null,
    notice:
      fill.filled > 0
        ? `${fill.filled} qualifizierte Plätze in die Endrunde eingesetzt.`
        : "Es waren keine Plätze einzusetzen (Ligaphase noch nicht abgeschlossen oder bereits eingesetzt).",
  };
}

export async function saveKnockoutMatchAction(
  tournamentId: string,
  input: {
    matchId: string;
    homeApplicationId: string;
    awayApplicationId: string;
    fieldId: string;
    scheduledAt: string;
    durationMinutes: string;
    confirmCompletedChange: boolean;
  },
): Promise<{ error: string | null }> {
  const access = await requireResultsManage();
  if (access.error) {
    return { error: access.error };
  }

  const loaded = await loadTournament(tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error };
  }

  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return { error: editable.error };
  }

  const homeParticipantId = input.homeApplicationId.trim();
  const awayParticipantId = input.awayApplicationId.trim();
  if (homeParticipantId && awayParticipantId && homeParticipantId === awayParticipantId) {
    return { error: "Ein Team kann nicht gegen sich selbst spielen." };
  }

  const durationMinutes = Number(input.durationMinutes);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 90) {
    return { error: "Spielzeit muss zwischen 5 und 90 Minuten liegen." };
  }

  const stage = await getAdminTournamentStage(tournamentId);
  const current = stage.matches.find((match) => match.id === input.matchId);
  if (!current || current.phase !== "knockout") {
    return { error: "Das KO-Spiel wurde nicht gefunden." };
  }

  const participants = await getTournamentParticipants(tournamentId);
  const homeRef = homeParticipantId
    ? resolveScheduleParticipantRef(homeParticipantId, participants)
    : emptyScheduleParticipantRef();
  const awayRef = awayParticipantId
    ? resolveScheduleParticipantRef(awayParticipantId, participants)
    : emptyScheduleParticipantRef();
  if ((homeParticipantId && !homeRef) || (awayParticipantId && !awayRef)) {
    return { error: "Nur bestätigte Teilnehmer können einem KO-Spiel zugeordnet werden." };
  }
  const home = homeRef ?? emptyScheduleParticipantRef();
  const away = awayRef ?? emptyScheduleParticipantRef();

  const hasResult = current.status === "completed" || current.homeScore != null;
  if (hasResult && !input.confirmCompletedChange) {
    return {
      error: "Bestehende Ergebnisse oder Folgepaarungen können dadurch zurückgesetzt werden.",
    };
  }

  const nextMatches = stage.matches.map((match) =>
    match.id === input.matchId
      ? {
          ...match,
          homeApplicationId: home.applicationId,
          awayApplicationId: away.applicationId,
          homeExternalTeamId: home.externalTeamId,
          awayExternalTeamId: away.externalTeamId,
        }
      : match,
  );
  if (hasDuplicateTeamInRound(nextMatches.filter((match) => match.phase === "knockout"))) {
    return { error: "Ein Team darf in derselben KO-Runde nur einmal spielen." };
  }

  const scheduledAtIso = datetimeLocalToIso(input.scheduledAt);
  if (input.fieldId && scheduledAtIso) {
    const conflictProbe = nextMatches
      .filter((match) => match.phase === "knockout")
      .map((match) =>
        match.id === input.matchId
          ? {
              id: match.id,
              fieldId: input.fieldId,
              scheduledAt: scheduledAtIso,
              durationMinutes,
            }
          : {
              id: match.id,
              fieldId: match.fieldId,
              scheduledAt: match.scheduledAt,
              durationMinutes: match.durationMinutes,
            },
      );
    const fieldConflicts = findKnockoutFieldConflicts(conflictProbe);
    if (fieldConflicts.length > 0) {
      return {
        error:
          "Spielfeld-Doppelbelegung: Zur gewählten Zeit ist dieses Feld bereits durch ein anderes Endrundenspiel belegt.",
      };
    }
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("tournament_matches")
    .update({
      ...matchSideDbColumns("home", home),
      ...matchSideDbColumns("away", away),
      field_id: input.fieldId || null,
      scheduled_at: scheduledAtIso,
      duration_minutes: durationMinutes,      ...(hasResult
        ? {
            home_score: null,
            away_score: null,
            home_penalties: null,
            away_penalties: null,
            decided_by: "regular" as const,
            status: "scheduled" as const,
          }
        : {}),
    })
    .eq("id", input.matchId)
    .eq("tournament_id", tournamentId);

  if (error) {
    return { error: toUserFacingDbError("Das KO-Spiel konnte nicht gespeichert werden.", error) };
  }

  const refreshed = await getAdminTournamentStage(tournamentId);
  const propagateError = await persistPropagatedMatches(
    supabase,
    tournamentId,
    refreshed.matches,
  );
  if (propagateError) {
    return { error: propagateError };
  }

  revalidateStage(loaded.tournament);
  return { error: null };
}

export async function saveKnockoutResultAction(
  tournamentId: string,
  matchId: string,
  input: {
    homeScore: string;
    awayScore: string;
    decidedBy: DecidedBy;
    homePenalties: string;
    awayPenalties: string;
  },
): Promise<{ error: string | null }> {
  const access = await requireResultsManage();
  if (access.error) {
    return { error: access.error };
  }

  const loaded = await loadTournament(tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error };
  }

  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return { error: editable.error };
  }

  const homeScore = parseScore(input.homeScore);
  const awayScore = parseScore(input.awayScore);
  if (homeScore == null || awayScore == null) {
    return { error: "Bitte gültige Tore (0–999) eintragen." };
  }

  const homePenalties =
    input.decidedBy === "penalties" ? parseScore(input.homePenalties) : null;
  const awayPenalties =
    input.decidedBy === "penalties" ? parseScore(input.awayPenalties) : null;

  const stage = await getAdminTournamentStage(tournamentId);
  const current = stage.matches.find((match) => match.id === matchId);
  if (!current || current.phase !== "knockout") {
    return { error: "Das KO-Spiel wurde nicht gefunden." };
  }

  // §F: a result can only be entered once BOTH participants are known. A saved
  // placeholder slot (seed/feeder, no team yet) must not receive a result — the
  // client disables the inputs, and this is the authoritative server guard.
  const homeKnown = current.homeApplicationId ?? current.homeExternalTeamId ?? null;
  const awayKnown = current.awayApplicationId ?? current.awayExternalTeamId ?? null;
  if (!homeKnown || !awayKnown) {
    return {
      error:
        "Für dieses K.-o.-Spiel stehen die Mannschaften noch nicht fest. Das Ergebnis kann erst nach der Qualifikation eingetragen werden.",
    };
  }

  const proposed = {
    ...current,
    homeScore,
    awayScore,
    status: "completed" as const,
    decidedBy: input.decidedBy,
    homePenalties,
    awayPenalties,
  };
  const outcome = resolveKnockoutOutcome(proposed);
  if (outcome.error || !outcome.winnerId) {
    return { error: outcome.error ?? "KO-Spiele brauchen einen eindeutigen Sieger." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("tournament_matches")
    .update({
      home_score: homeScore,
      away_score: awayScore,
      decided_by: input.decidedBy,
      home_penalties: homePenalties,
      away_penalties: awayPenalties,
      status: "completed",
    })
    .eq("id", matchId)
    .eq("tournament_id", tournamentId);

  if (error) {
    return { error: toUserFacingDbError("Das Ergebnis konnte nicht gespeichert werden.", error) };
  }

  const refreshed = await getAdminTournamentStage(tournamentId);
  const propagateError = await persistPropagatedMatches(
    supabase,
    tournamentId,
    refreshed.matches,
  );
  if (propagateError) {
    return { error: propagateError };
  }

  revalidateStage(loaded.tournament);
  return { error: null };
}

/**
 * Hard-delete all KO matches for a tournament (phase = knockout).
 * Idempotent when no KO exists. Does not touch tournament.status,
 * group-stage matches, applications, or external teams.
 */
export async function deleteTournamentKnockoutAction(
  tournamentId: string,
): Promise<{ error: string | null }> {
  const access = await requireResultsManage();
  if (access.error) {
    return { error: access.error };
  }

  const loaded = await loadTournament(tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error };
  }

  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return { error: editable.error };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("tournament_matches")
    .delete()
    .eq("tournament_id", tournamentId)
    .eq("phase", "knockout");

  if (error) {
    return {
      error: toUserFacingDbError("Das KO-System konnte nicht gelöscht werden.", error),
    };
  }

  // C6-H D2: rewind lifecycle only after KO delete succeeded + authoritative reread.
  const lifecycleSync = await syncLifecycleAfterKnockoutRemoved(tournamentId);
  if (lifecycleSync.error) {
    return { error: lifecycleSync.error };
  }

  revalidateStage(loaded.tournament);
  return { error: null };
}

export async function completeTournamentAction(
  tournamentId: string,
): Promise<{ error: string | null }> {
  const access = await requireResultsManage();
  if (access.error) {
    return { error: access.error };
  }

  const loaded = await loadTournament(tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error };
  }

  const stage = await getAdminTournamentStage(tournamentId);
  if (!stage.ready) return { error: "Der Spielplan konnte nicht geprüft werden." };
  const mode = resolveTournamentCompletionMode({
    competitionFormat: loaded.tournament.competition_format,
    groupCount: stage.groups.length,
    ageGroup: loaded.tournament.age_group,
    playFormat: loaded.tournament.play_format,
  });
  if (!isTournamentCompletionEligible(stage.matches, mode)) {
    return { error: mode === "bambini-no-scoring"
      ? "Alle Bambini-Spiele müssen zuerst beendet oder abgesagt sein. Mindestens ein Spiel muss beendet sein."
      : "Das Finale muss zuerst mit einem eindeutigen Sieger abgeschlossen sein." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("tournaments")
    .update({ status: "completed", lifecycle_state: "completed" })
    .eq("id", tournamentId);

  if (error) {
    return { error: toUserFacingDbError("Das Turnier konnte nicht abgeschlossen werden.", error) };
  }

  revalidateStage(loaded.tournament);
  return { error: null };
}

/**
 * C6-H D2: Explicit confirmed reopen. Server derives lifecycle destination.
 * Sets marketing status to active + lifecycle_state in one update.
 */
export async function reopenTournamentAction(
  tournamentId: string,
  confirm: boolean,
): Promise<{ error: string | null }> {
  const access = await requireResultsManage();
  if (access.error) {
    return { error: access.error };
  }

  if (confirm !== true) {
    return {
      error: "Wiedereröffnung eines abgeschlossenen Turniers erfordert eine Bestätigung.",
    };
  }

  const loaded = await loadTournament(tournamentId);
  if (!loaded.tournament) {
    return { error: loaded.error };
  }

  const planned = await planReopenTournamentLifecycle(tournamentId);
  if (planned.error || !planned.destination) {
    return { error: planned.error ?? "Wiedereröffnung ist nicht möglich." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("tournaments")
    .update({
      status: "active",
      lifecycle_state: planned.destination,
    })
    .eq("id", tournamentId);

  if (error) {
    return {
      error: toUserFacingDbError("Das Turnier konnte nicht wiedereröffnet werden.", error),
    };
  }

  revalidateStage(loaded.tournament);
  return { error: null };
}

async function persistPropagatedMatches(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tournamentId: string,
  matches: TournamentMatchRecord[],
): Promise<string | null> {
  const knockout = matches.filter((match) => match.phase === "knockout");
  const next = propagateKnockoutTeams(knockout);
  const previous = new Map(knockout.map((match) => [match.id, match]));

  for (const match of next) {
    const before = previous.get(match.id);
    if (!before) {
      continue;
    }
    const homeChanged =
      before.homeApplicationId !== match.homeApplicationId ||
      (before.homeExternalTeamId ?? null) !== (match.homeExternalTeamId ?? null);
    const awayChanged =
      before.awayApplicationId !== match.awayApplicationId ||
      (before.awayExternalTeamId ?? null) !== (match.awayExternalTeamId ?? null);
    const changed =
      homeChanged ||
      awayChanged ||
      before.status !== match.status ||
      before.homeScore !== match.homeScore ||
      before.awayScore !== match.awayScore ||
      before.homePenalties !== match.homePenalties ||
      before.awayPenalties !== match.awayPenalties ||
      before.decidedBy !== match.decidedBy;
    if (!changed) {
      continue;
    }

    const { error } = await supabase
      .from("tournament_matches")
      .update({
        ...matchSideDbColumns(
          "home",
          knockoutSideRef(match.homeApplicationId, match.homeExternalTeamId),
        ),
        ...matchSideDbColumns(
          "away",
          knockoutSideRef(match.awayApplicationId, match.awayExternalTeamId),
        ),
        status: match.status,
        home_score: match.homeScore,
        away_score: match.awayScore,
        home_penalties: match.homePenalties,
        away_penalties: match.awayPenalties,
        decided_by: match.decidedBy,
      })
      .eq("id", match.id)
      .eq("tournament_id", tournamentId);

    if (error) {
      return toUserFacingDbError("Die Folgepaarungen konnten nicht aktualisiert werden.", error);
    }
  }

  return null;
}
