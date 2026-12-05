import type { TournamentLiveMessageRow } from "@/lib/supabase/database";
import type {
  HelperLiveMessage,
  LiveMessageRecord,
  PublicLiveMessage,
} from "@/types/live-messages";

/**
 * Release 7.1E — pure visibility rules (no I/O, `now` as parameter).
 *
 * These mirror the RLS policy. They are applied again in application code
 * because a signed-in admin viewing the public page would otherwise read
 * drafts/helper messages through the admin policy.
 */

export function mapLiveMessageRow(row: TournamentLiveMessageRow): LiveMessageRecord {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    category: row.category,
    audience: row.audience,
    fieldId: row.field_id ?? null,
    title: row.title,
    body: row.body,
    status: row.status,
    pinned: row.pinned === true,
    publishAt: row.publish_at ?? null,
    expiresAt: row.expires_at ?? null,
    withdrawnAt: row.withdrawn_at ?? null,
    surfaceLive: row.surface_live !== false,
    surfaceArena: row.surface_arena === true,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

/** published + not withdrawn + due + not expired (audience-agnostic). */
export function isMessageLive(message: LiveMessageRecord, now: Date): boolean {
  if (message.status !== "published" || message.withdrawnAt) {
    return false;
  }
  const nowMs = now.getTime();
  const publishMs = toMs(message.publishAt);
  if (publishMs !== null && publishMs > nowMs) {
    return false;
  }
  const expiresMs = toMs(message.expiresAt);
  if (expiresMs !== null && expiresMs <= nowMs) {
    return false;
  }
  return true;
}

/** Strict public rule: audience=public AND live AND shown on the live surface. */
export function isPubliclyVisible(message: LiveMessageRecord, now: Date): boolean {
  return (
    message.audience === "public" &&
    message.surfaceLive &&
    isMessageLive(message, now)
  );
}

/** Helper rule: public + helpers + fields scoped to THIS field (never another). */
export function isVisibleToHelper(
  message: LiveMessageRecord,
  context: { tournamentId: string; fieldId: string },
  now: Date,
): boolean {
  if (message.tournamentId !== context.tournamentId) {
    return false;
  }
  if (!isMessageLive(message, now)) {
    return false;
  }
  if (message.audience === "public" || message.audience === "helpers") {
    return true;
  }
  return message.audience === "fields" && message.fieldId === context.fieldId;
}

function displayTimeMs(message: LiveMessageRecord): number {
  return (
    toMs(message.publishAt) ?? toMs(message.createdAt) ?? 0
  );
}

/** Pinned first, then newest first; stable tie-break on id. */
export function sortLiveMessages<T extends LiveMessageRecord>(messages: T[]): T[] {
  return [...messages].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const delta = displayTimeMs(b) - displayTimeMs(a);
    if (delta !== 0) return delta;
    return a.id.localeCompare(b.id);
  });
}

export function toPublicLiveMessage(message: LiveMessageRecord): PublicLiveMessage {
  return {
    id: message.id,
    category: message.category,
    title: message.title,
    body: message.body,
    pinned: message.pinned,
    publishedAt: message.publishAt ?? message.createdAt,
    expiresAt: message.expiresAt,
  };
}

export function toHelperLiveMessage(message: LiveMessageRecord): HelperLiveMessage {
  return {
    id: message.id,
    category: message.category,
    audience: message.audience,
    fieldId: message.fieldId,
    title: message.title,
    body: message.body,
    pinned: message.pinned,
    publishedAt: message.publishAt ?? message.createdAt,
    expiresAt: message.expiresAt,
  };
}

export function selectPublicMessages(
  messages: LiveMessageRecord[],
  now: Date,
): PublicLiveMessage[] {
  return sortLiveMessages(messages.filter((m) => isPubliclyVisible(m, now))).map(
    toPublicLiveMessage,
  );
}

export function selectHelperMessages(
  messages: LiveMessageRecord[],
  context: { tournamentId: string; fieldId: string },
  now: Date,
): HelperLiveMessage[] {
  return sortLiveMessages(
    messages.filter((m) => isVisibleToHelper(m, context, now)),
  ).map(toHelperLiveMessage);
}
