"use server";

import { revalidatePath, updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireLiveMessagesManage } from "@/lib/rbac/action-access";
import { toUserFacingDbError } from "@/lib/db/errors";
import {
  LIVE_MESSAGES_MIGRATION_UNAVAILABLE_MESSAGE,
  messageForMissingMigration,
} from "@/lib/control/migration-unavailable";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { buildTimePredictionModel, matchRecordToTimeInput } from "@/lib/control/time-predictions";
import { buildDelayDraftFromPrediction } from "@/lib/control/live-message-draft";
import {
  isLiveMessageUuid,
  validateLiveMessageInput,
} from "@/lib/control/live-message-sanitize";
import { mapLiveMessageRow } from "@/lib/control/live-message-visibility";
import type { TournamentLiveMessageRow } from "@/lib/supabase/database";
import type {
  LiveMessageInput,
  LiveMessageRecord,
  SanitizedLiveMessageInput,
} from "@/types/live-messages";
import {
  LIVE_MESSAGE_AUDIENCE_LABELS,
  LIVE_MESSAGE_CATEGORY_LABELS,
} from "@/types/live-messages";

/**
 * Release 7.1E — admin live-message actions (server actions).
 *
 * - Authorization: tournaments.manage OR schedule.manage (RBAC check first),
 *   then RLS (`has_rbac_permission`) enforces the same on the database.
 * - All text is validated + sanitized to plain text server-side.
 * - Nothing here publishes automatically: `draftDelayMessageFromPrediction`
 *   only ever inserts status=draft. Publishing is an explicit admin action.
 * - Writes use the session client (createClient + RLS); no service role.
 */

function liveMessageDbError(
  fallback: string,
  error?: { message?: string; code?: string } | null,
) {
  return (
    messageForMissingMigration(error, LIVE_MESSAGES_MIGRATION_UNAVAILABLE_MESSAGE) ??
    toUserFacingDbError(fallback, error)
  );
}

export type LiveMessageActionResult = {
  error: string | null;
  message?: LiveMessageRecord;
};

export type LiveMessagePreview = {
  error: string | null;
  preview?: {
    title: string;
    body: string;
    categoryLabel: string;
    audienceLabel: string;
    fieldId: string | null;
    pinned: boolean;
    publishAt: string | null;
    expiresAt: string | null;
    /** Honest visibility summary for the admin. */
    visibility: string;
  };
};

const GENERIC_ERROR = "Die Nachricht konnte nicht gespeichert werden.";

function fail(error: string): LiveMessageActionResult {
  return { error };
}

function revalidateAll(tournamentId: string) {
  // Public messages can be withdrawn or changed to a private audience.
  updateTag("public-live-snapshots");
  revalidatePath(`/admin/turniere/${tournamentId}/steuerung`);
  revalidatePath(`/live/${tournamentId}`);
  revalidatePath("/live");
  revalidatePath("/helper");
}

function describeVisibility(input: SanitizedLiveMessageInput): string {
  switch (input.audience) {
    case "public":
      return input.surfaceLive
        ? "Sichtbar für alle Besucher der öffentlichen Live-Seite."
        : "Öffentliche Zielgruppe, aber nicht auf der Live-Seite angezeigt.";
    case "helpers":
      return "Nur sichtbar für Helfer (alle Felder). Nicht öffentlich.";
    default:
      return "Nur sichtbar für den Helfer dieses einen Felds. Nicht öffentlich.";
  }
}

async function assertFieldInTournament(
  tournamentId: string,
  fieldId: string,
): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("tournament_fields")
    .select("id")
    .eq("id", fieldId)
    .eq("tournament_id", tournamentId)
    .maybeSingle();
  return Boolean(data);
}

async function loadMessage(
  tournamentId: string,
  messageId: string,
): Promise<TournamentLiveMessageRow | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("tournament_live_messages")
    .select("*")
    .eq("id", messageId)
    .eq("tournament_id", tournamentId)
    .maybeSingle();
  return (data as TournamentLiveMessageRow | null) ?? null;
}

async function guard(tournamentId: string, messageId?: string) {
  const access = await requireLiveMessagesManage();
  if (access.error) {
    return { error: access.error as string, userId: null as string | null };
  }
  if (!isLiveMessageUuid(tournamentId) || (messageId !== undefined && !isLiveMessageUuid(messageId))) {
    return { error: "Ungültige Eingabe.", userId: null };
  }
  return { error: null, userId: access.session?.user?.id ?? null };
}

/** Validate + sanitize without writing. Used by the preview button. */
export async function previewLiveMessageAction(
  tournamentId: string,
  input: LiveMessageInput,
): Promise<LiveMessagePreview> {
  const access = await guard(tournamentId);
  if (access.error) return { error: access.error };

  const validated = validateLiveMessageInput(input);
  if (!validated.ok) return { error: validated.error };
  const value = validated.value;

  return {
    error: null,
    preview: {
      title: value.title,
      body: value.body,
      categoryLabel: LIVE_MESSAGE_CATEGORY_LABELS[value.category],
      audienceLabel: LIVE_MESSAGE_AUDIENCE_LABELS[value.audience],
      fieldId: value.fieldId,
      pinned: value.pinned,
      publishAt: value.publishAt,
      expiresAt: value.expiresAt,
      visibility: describeVisibility(value),
    },
  };
}

async function insertDraft(
  tournamentId: string,
  value: SanitizedLiveMessageInput,
  userId: string | null,
): Promise<LiveMessageActionResult> {
  if (value.fieldId && !(await assertFieldInTournament(tournamentId, value.fieldId))) {
    return fail("Das Feld gehört nicht zu diesem Turnier.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournament_live_messages")
    .insert({
      tournament_id: tournamentId,
      category: value.category,
      audience: value.audience,
      field_id: value.fieldId,
      title: value.title,
      body: value.body,
      status: "draft",
      pinned: value.pinned,
      publish_at: value.publishAt,
      expires_at: value.expiresAt,
      surface_live: value.surfaceLive,
      surface_arena: value.surfaceArena,
      created_by: userId,
      updated_by: userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    return fail(liveMessageDbError(GENERIC_ERROR, error));
  }

  revalidateAll(tournamentId);
  return { error: null, message: mapLiveMessageRow(data as TournamentLiveMessageRow) };
}

/** Create a message as DRAFT (never published on creation). */
export async function createLiveMessageAction(
  tournamentId: string,
  input: LiveMessageInput,
): Promise<LiveMessageActionResult> {
  const access = await guard(tournamentId);
  if (access.error) return fail(access.error);

  const validated = validateLiveMessageInput(input);
  if (!validated.ok) return fail(validated.error);

  return insertDraft(tournamentId, validated.value, access.userId);
}

/** Edit a draft or published message. Withdrawn messages must be re-published first. */
export async function updateLiveMessageAction(
  tournamentId: string,
  messageId: string,
  input: LiveMessageInput,
): Promise<LiveMessageActionResult> {
  const access = await guard(tournamentId, messageId);
  if (access.error) return fail(access.error);

  const validated = validateLiveMessageInput(input);
  if (!validated.ok) return fail(validated.error);
  const value = validated.value;

  const existing = await loadMessage(tournamentId, messageId);
  if (!existing) return fail("Die Nachricht wurde nicht gefunden.");
  if (existing.status === "withdrawn") {
    return fail("Zurückgezogene Nachrichten können nicht bearbeitet werden.");
  }
  if (value.fieldId && !(await assertFieldInTournament(tournamentId, value.fieldId))) {
    return fail("Das Feld gehört nicht zu diesem Turnier.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournament_live_messages")
    .update({
      category: value.category,
      audience: value.audience,
      field_id: value.fieldId,
      title: value.title,
      body: value.body,
      pinned: value.pinned,
      // A published message keeps its publication time when the form leaves it empty.
      publish_at:
        value.publishAt ?? (existing.status === "published" ? existing.publish_at : null),
      expires_at: value.expiresAt,
      surface_live: value.surfaceLive,
      surface_arena: value.surfaceArena,
      updated_by: access.userId,
    })
    .eq("id", messageId)
    .eq("tournament_id", tournamentId)
    .neq("status", "withdrawn")
    .select("*")
    .maybeSingle();

  if (error) return fail(liveMessageDbError(GENERIC_ERROR, error));
  if (!data) return fail("Die Nachricht wurde zwischenzeitlich geändert.");

  revalidateAll(tournamentId);
  return { error: null, message: mapLiveMessageRow(data as TournamentLiveMessageRow) };
}

/**
 * Publish (or re-publish) explicitly. `publish_at` in the future stays a
 * scheduled publication; otherwise it becomes due now.
 */
export async function publishLiveMessageAction(
  tournamentId: string,
  messageId: string,
): Promise<LiveMessageActionResult> {
  const access = await guard(tournamentId, messageId);
  if (access.error) return fail(access.error);

  const existing = await loadMessage(tournamentId, messageId);
  if (!existing) return fail("Die Nachricht wurde nicht gefunden.");
  if (existing.status === "published") return fail("Die Nachricht ist bereits veröffentlicht.");

  const nowIso = new Date().toISOString();
  const futurePublish =
    existing.publish_at && Date.parse(existing.publish_at) > Date.now();
  const publishAt = futurePublish ? existing.publish_at : nowIso;

  if (
    existing.expires_at &&
    Date.parse(existing.expires_at) <= Date.parse(publishAt as string)
  ) {
    return fail("Das Ablaufdatum liegt vor der Veröffentlichung. Bitte zuerst anpassen.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournament_live_messages")
    .update({
      status: "published",
      withdrawn_at: null,
      publish_at: publishAt,
      updated_by: access.userId,
    })
    .eq("id", messageId)
    .eq("tournament_id", tournamentId)
    .neq("status", "published")
    .select("*")
    .maybeSingle();

  if (error) return fail(liveMessageDbError(GENERIC_ERROR, error));
  if (!data) return fail("Die Nachricht wurde zwischenzeitlich geändert.");

  revalidateAll(tournamentId);
  return { error: null, message: mapLiveMessageRow(data as TournamentLiveMessageRow) };
}

/** Withdraw a published (or scheduled) message; it disappears everywhere. */
export async function withdrawLiveMessageAction(
  tournamentId: string,
  messageId: string,
): Promise<LiveMessageActionResult> {
  const access = await guard(tournamentId, messageId);
  if (access.error) return fail(access.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournament_live_messages")
    .update({
      status: "withdrawn",
      withdrawn_at: new Date().toISOString(),
      pinned: false,
      updated_by: access.userId,
    })
    .eq("id", messageId)
    .eq("tournament_id", tournamentId)
    .eq("status", "published")
    .select("*")
    .maybeSingle();

  if (error) return fail(liveMessageDbError(GENERIC_ERROR, error));
  if (!data) return fail("Nur veröffentlichte Nachrichten können zurückgezogen werden.");

  revalidateAll(tournamentId);
  return { error: null, message: mapLiveMessageRow(data as TournamentLiveMessageRow) };
}

export async function setLiveMessagePinnedAction(
  tournamentId: string,
  messageId: string,
  pinned: boolean,
): Promise<LiveMessageActionResult> {
  const access = await guard(tournamentId, messageId);
  if (access.error) return fail(access.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournament_live_messages")
    .update({ pinned: pinned === true, updated_by: access.userId })
    .eq("id", messageId)
    .eq("tournament_id", tournamentId)
    .neq("status", "withdrawn")
    .select("*")
    .maybeSingle();

  if (error) return fail(liveMessageDbError(GENERIC_ERROR, error));
  if (!data) return fail("Die Nachricht wurde nicht gefunden oder ist zurückgezogen.");

  revalidateAll(tournamentId);
  return { error: null, message: mapLiveMessageRow(data as TournamentLiveMessageRow) };
}

/** Set or clear the expiry (`null` = no expiry). */
export async function setLiveMessageExpiryAction(
  tournamentId: string,
  messageId: string,
  expiresAt: string | null,
): Promise<LiveMessageActionResult> {
  const access = await guard(tournamentId, messageId);
  if (access.error) return fail(access.error);

  let expiresIso: string | null = null;
  if (expiresAt) {
    const ms = Date.parse(expiresAt);
    if (Number.isNaN(ms)) return fail("Ungültiges Datum.");
    expiresIso = new Date(ms).toISOString();
  }

  const existing = await loadMessage(tournamentId, messageId);
  if (!existing) return fail("Die Nachricht wurde nicht gefunden.");
  if (existing.status === "withdrawn") {
    return fail("Zurückgezogene Nachrichten können nicht geändert werden.");
  }
  if (
    expiresIso &&
    existing.publish_at &&
    Date.parse(expiresIso) <= Date.parse(existing.publish_at)
  ) {
    return fail("Das Ablaufdatum muss nach der Veröffentlichung liegen.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournament_live_messages")
    .update({ expires_at: expiresIso, updated_by: access.userId })
    .eq("id", messageId)
    .eq("tournament_id", tournamentId)
    .neq("status", "withdrawn")
    .select("*")
    .maybeSingle();

  if (error) return fail(liveMessageDbError(GENERIC_ERROR, error));
  if (!data) return fail("Die Nachricht wurde zwischenzeitlich geändert.");

  revalidateAll(tournamentId);
  return { error: null, message: mapLiveMessageRow(data as TournamentLiveMessageRow) };
}

/** Only drafts can be deleted; published history is withdrawn, never erased. */
export async function deleteLiveMessageDraftAction(
  tournamentId: string,
  messageId: string,
): Promise<LiveMessageActionResult> {
  const access = await guard(tournamentId, messageId);
  if (access.error) return fail(access.error);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournament_live_messages")
    .delete()
    .eq("id", messageId)
    .eq("tournament_id", tournamentId)
    .eq("status", "draft")
    .select("id");

  if (error) return fail(liveMessageDbError(GENERIC_ERROR, error));
  if (!data || data.length === 0) {
    return fail("Nur Entwürfe können gelöscht werden.");
  }

  revalidateAll(tournamentId);
  return { error: null };
}

export type DraftDelayResult = LiveMessageActionResult & {
  code: "ok" | "no-delay" | "unauthorized" | "error";
};

/**
 * "Draft Verspätungs-Hinweis": builds a delay notice from the SERVER-computed
 * time prediction and stores it as a DRAFT. It NEVER publishes; an admin must
 * review and publish it explicitly in the live-messages panel.
 */
export async function draftDelayMessageFromPrediction(
  tournamentId: string,
): Promise<DraftDelayResult> {
  const access = await guard(tournamentId);
  if (access.error) {
    return { error: access.error, code: "unauthorized" };
  }

  const stage = await getAdminTournamentStage(tournamentId);
  if (!stage.ready) {
    return { error: LIVE_MESSAGES_MIGRATION_UNAVAILABLE_MESSAGE, code: "error" };
  }

  const model = buildTimePredictionModel(stage.matches.map(matchRecordToTimeInput), {
    now: new Date().toISOString(),
  });
  const draft = buildDelayDraftFromPrediction(
    model,
    stage.fields.map((field) => ({ id: field.id, name: field.name })),
  );
  if (!draft.ok) {
    return {
      error: "Aktuell keine nennenswerte Verspätung – es wurde kein Entwurf erstellt.",
      code: "no-delay",
    };
  }

  const validated = validateLiveMessageInput(draft.input);
  if (!validated.ok) {
    return { error: validated.error, code: "error" };
  }

  const created = await insertDraft(tournamentId, validated.value, access.userId);
  return { ...created, code: created.error ? "error" : "ok" };
}
