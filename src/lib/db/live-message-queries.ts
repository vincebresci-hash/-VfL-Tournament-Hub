import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import { requireLiveMessagesManage } from "@/lib/rbac/action-access";
import { isMissingRelationError } from "@/lib/db/errors";
import {
  isLiveMessageUuid,
} from "@/lib/control/live-message-sanitize";
import {
  mapLiveMessageRow,
  selectHelperMessages,
  selectPublicMessages,
  sortLiveMessages,
} from "@/lib/control/live-message-visibility";
import type { TournamentLiveMessageRow } from "@/lib/supabase/database";
import type {
  HelperLiveMessage,
  LiveMessageRecord,
  PublicLiveMessage,
} from "@/types/live-messages";

/**
 * Release 7.1E — live message reads.
 *
 * AUDIENCE ISOLATION
 * - `listPublicForTournament` is the ONLY read used by the public live page. It
 *   narrows to audience=public + published + not withdrawn in the query AND
 *   re-applies the full visibility rule (due/expiry/surface) in code, because a
 *   signed-in admin would otherwise read drafts through the admin RLS policy.
 *   It never selects `field_id`, author columns or helper/field audiences.
 * - `listForHelper` is server-only (service role) and is scoped by the
 *   tournament + field of an already validated helper session.
 * - `listForAdmin` requires tournaments.manage OR schedule.manage.
 */

const PUBLIC_COLUMNS =
  "id, tournament_id, category, title, body, status, pinned, publish_at, expires_at, withdrawn_at, surface_live, created_at, updated_at";

type PublicMessageRow = Pick<
  TournamentLiveMessageRow,
  | "id"
  | "tournament_id"
  | "category"
  | "title"
  | "body"
  | "status"
  | "pinned"
  | "publish_at"
  | "expires_at"
  | "withdrawn_at"
  | "surface_live"
  | "created_at"
  | "updated_at"
>;

function publicRowToRecord(row: PublicMessageRow): LiveMessageRecord {
  return mapLiveMessageRow({
    ...row,
    audience: "public",
    field_id: null,
    surface_arena: false,
    created_by: null,
    updated_by: null,
  });
}

/** Published public messages for the live page: pinned first, newest first. */
export async function listPublicForTournament(
  tournamentId: string,
  now: Date = new Date(),
): Promise<PublicLiveMessage[]> {
  if (!isLiveMessageUuid(tournamentId)) {
    return [];
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("tournament_live_messages")
      .select(PUBLIC_COLUMNS)
      .eq("tournament_id", tournamentId)
      .eq("audience", "public")
      .eq("status", "published")
      .is("withdrawn_at", null);

    if (error) {
      // Missing table (migration not applied) or RLS failure: show nothing.
      return [];
    }

    const records = ((data ?? []) as unknown as PublicMessageRow[]).map(
      publicRowToRecord,
    );
    return selectPublicMessages(records, now);
  } catch {
    return [];
  }
}

export type LiveMessageAdminList = {
  messages: LiveMessageRecord[];
  error: string | null;
  /** false when the migration has not been applied yet. */
  ready: boolean;
};

/** Full history for the Steuerung panel (all audiences/statuses). */
export async function listForAdmin(
  tournamentId: string,
): Promise<LiveMessageAdminList> {
  const access = await requireLiveMessagesManage();
  if (access.error) {
    return { messages: [], error: access.error, ready: true };
  }
  if (!isLiveMessageUuid(tournamentId)) {
    return { messages: [], error: "Ungültiges Turnier.", ready: true };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournament_live_messages")
    .select("*")
    .eq("tournament_id", tournamentId)
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingRelationError(error)) {
      return { messages: [], error: null, ready: false };
    }
    return {
      messages: [],
      error: "Die Nachrichten konnten nicht geladen werden.",
      ready: true,
    };
  }

  return {
    messages: sortLiveMessages(
      ((data ?? []) as TournamentLiveMessageRow[]).map(mapLiveMessageRow),
    ),
    error: null,
    ready: true,
  };
}

/**
 * Messages for ONE field helper: public + helpers + fields scoped to exactly
 * this field. The caller must pass the context of a validated helper session.
 */
export async function listForHelper(context: {
  tournamentId: string;
  fieldId: string;
}): Promise<HelperLiveMessage[]> {
  if (
    !isLiveMessageUuid(context.tournamentId) ||
    !isLiveMessageUuid(context.fieldId)
  ) {
    return [];
  }

  // Prefer service_role (bypasses RLS for helpers/fields audiences) when the
  // table is granted; fall back to the public client (anon SELECT + public RLS).
  // Never throw — missing messages must not crash the helper board.
  try {
    const admin = createServiceRoleClientIfConfigured();
    if (admin) {
      const privileged = await admin
        .from("tournament_live_messages")
        .select("*")
        .eq("tournament_id", context.tournamentId)
        .eq("status", "published")
        .is("withdrawn_at", null)
        .or(
          `audience.in.(public,helpers),and(audience.eq.fields,field_id.eq.${context.fieldId})`,
        );
      if (!privileged.error) {
        return selectHelperMessages(
          ((privileged.data ?? []) as TournamentLiveMessageRow[]).map(mapLiveMessageRow),
          context,
          new Date(),
        );
      }
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("tournament_live_messages")
      .select("*")
      .eq("tournament_id", context.tournamentId)
      .eq("status", "published")
      .is("withdrawn_at", null)
      .eq("audience", "public");

    if (error) {
      return [];
    }

    return selectHelperMessages(
      ((data ?? []) as TournamentLiveMessageRow[]).map(mapLiveMessageRow),
      context,
      new Date(),
    );
  } catch {
    return [];
  }
}
