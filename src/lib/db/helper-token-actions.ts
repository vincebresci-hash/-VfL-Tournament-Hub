"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { requireAnyPermissionAccess } from "@/lib/rbac/action-access";
import { requireEditableTournament } from "@/lib/db/require-editable-tournament";
import { isMissingRelationError, toUserFacingDbError } from "@/lib/db/errors";
import {
  HELPER_TOKENS_MIGRATION_UNAVAILABLE_MESSAGE,
  messageForMissingMigration,
} from "@/lib/control/migration-unavailable";
import { getSiteUrl } from "@/lib/site";
import {
  HELPER_SERVICE_UNAVAILABLE_ADMIN_MESSAGE,
  isHelperServiceConfigured,
} from "@/lib/control/helper-service-config";
import {
  buildHelperAccessUrl,
  generateHelperToken,
  hashHelperToken,
  helperExpiryDate,
  normalizeHelperExpiryHours,
  normalizeHelperLabel,
} from "@/lib/control/helper-tokens";
import {
  helperFieldIdsFromPayload,
  isHelperFieldUuid,
  normalizeHelperFieldIds,
} from "@/lib/control/helper-field-access";
import {
  invalidateHelperTokenReveals,
  listHelperTokenRevealSummaries,
  readHelperTokenRevealPlaintext,
  upsertHelperTokenReveal,
  type HelperTokenRevealSummary,
} from "@/lib/control/helper-token-reveal";

/**
 * Release 7.1B — admin helper-token management (server actions).
 *
 * The plaintext token is generated here and returned to the calling admin as
 * part of the access URL. Only the SHA-256 hash reaches the database via
 * SECURITY DEFINER RPCs (RBAC re-checked inside). For up to 30 minutes the
 * plaintext may also live in an HttpOnly AES-GCM cookie bound to the issuing
 * admin session — never in the DB, never in localStorage, never logged.
 */

export type HelperTokenSummary = {
  id: string;
  /** Primary/default field (BC: `tournament_helper_tokens.field_id`). */
  fieldId: string;
  /** All granted fields (always includes `fieldId`; single-field → `[fieldId]`). */
  fieldIds: string[];
  label: string;
  expiresAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  /** active | expiring (<60m) | expired | revoked — derived at read time. */
  state: "active" | "expiring" | "expired" | "revoked";
};

export type { HelperTokenRevealSummary };

export type HelperTokenIssueResult = {
  error: string | null;
  /** Present after issue/renew, and again via reveal while the 30m window is open. */
  accessUrl?: string;
  tokenId?: string;
  fieldId?: string;
  fieldIds?: string[];
  label?: string;
  expiresAt?: string;
  /** Absolute end of the temporary admin QR/link redisplay window. */
  revealExpiresAt?: string;
};

export type HelperTokenSimpleResult = {
  error: string | null;
  revokedTokens?: number;
};

const CONTROL_PERMISSIONS = ["results.manage", "schedule.manage"] as const;

async function requireControlAccess() {
  return requireAnyPermissionAccess([...CONTROL_PERMISSIONS]);
}

function requireHelperServiceForIssuance(): HelperTokenIssueResult | null {
  if (isHelperServiceConfigured()) {
    return null;
  }
  return { error: HELPER_SERVICE_UNAVAILABLE_ADMIN_MESSAGE };
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

async function requestOrigin() {
  try {
    const store = await headers();
    const host = store.get("x-forwarded-host") ?? store.get("host");
    if (host) {
      const proto =
        store.get("x-forwarded-proto") ??
        (host.startsWith("localhost") || host.startsWith("127.0.0.1")
          ? "http"
          : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // fall through to canonical site URL
  }
  return getSiteUrl();
}

function revalidateControl(tournamentId: string) {
  revalidatePath(`/admin/turniere/${tournamentId}/steuerung`);
}

function rpcErrorMessage(
  error: { message?: string; code?: string },
  fallback: string,
) {
  const missing = messageForMissingMigration(
    error,
    HELPER_TOKENS_MIGRATION_UNAVAILABLE_MESSAGE,
  );
  if (missing) return missing;

  const message = error.message ?? "";
  if (error.code === "42501" || message.includes("Not authorized")) {
    return "Keine Berechtigung für diese Aktion.";
  }
  if (message.includes("Steuerung ist gesperrt")) {
    return "Das Turnier ist abgeschlossen. Steuerung ist gesperrt.";
  }
  if (message.includes("Field does not belong")) {
    return "Das Feld gehört nicht zu diesem Turnier.";
  }
  if (message.includes("At least one field")) {
    return "Bitte mindestens ein Feld auswählen.";
  }
  if (message.includes("Token not found")) {
    return "Der Helfer-Zugang wurde nicht gefunden.";
  }
  return toUserFacingDbError(fallback, error);
}

/**
 * Issue one helper access (one QR/link) for >= 1 fields of the tournament.
 * The primary/default field is chosen by the database (lowest sort_order).
 */
export async function issueHelperTokenAction(
  tournamentId: string,
  fieldIds: string[],
  label: string,
  expiresInHours: number = 12,
): Promise<HelperTokenIssueResult> {
  const access = await requireControlAccess();
  if (access.error) {
    return { error: access.error };
  }

  const serviceGate = requireHelperServiceForIssuance();
  if (serviceGate) {
    return serviceGate;
  }

  if (!isUuid(tournamentId)) {
    return { error: "Ungültiges Turnier oder Feld." };
  }
  const requestedFieldIds = Array.isArray(fieldIds) ? fieldIds : [];
  if (requestedFieldIds.length === 0) {
    return { error: "Bitte mindestens ein Feld auswählen." };
  }
  if (!requestedFieldIds.every((id) => isHelperFieldUuid(id))) {
    return { error: "Ungültiges Turnier oder Feld." };
  }
  const grantedFieldIds = normalizeHelperFieldIds(requestedFieldIds);

  const normalizedLabel = normalizeHelperLabel(label);
  if (!normalizedLabel) {
    return { error: "Bitte eine Bezeichnung (max. 80 Zeichen) angeben." };
  }

  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return { error: editable.error };
  }

  const plaintext = generateHelperToken();
  const expiresAt = helperExpiryDate(normalizeHelperExpiryHours(expiresInHours));
  const accessExpiresAt = expiresAt.toISOString();

  const supabase = await createClient();
  const tokenHash = hashHelperToken(plaintext);
  let { data, error } = await supabase.rpc("issue_tournament_helper_token_multi", {
    p_tournament_id: tournamentId,
    p_field_ids: grantedFieldIds,
    p_label: normalizedLabel,
    p_token_hash: tokenHash,
    p_expires_at: accessExpiresAt,
  });

  // Multi-field migration not applied yet: single-field access keeps working via
  // the legacy RPC (backward compatible); multi-field access fails closed.
  if (error && isMissingRelationError(error) && grantedFieldIds.length === 1) {
    ({ data, error } = await supabase.rpc("issue_tournament_helper_token", {
      p_tournament_id: tournamentId,
      p_field_id: grantedFieldIds[0],
      p_label: normalizedLabel,
      p_token_hash: tokenHash,
      p_expires_at: accessExpiresAt,
    }));
  }

  if (error) {
    return {
      error: rpcErrorMessage(error, "Der Helfer-Zugang konnte nicht erstellt werden."),
    };
  }

  const payload = (data ?? {}) as {
    token_id?: string;
    field_id?: string;
    field_ids?: unknown;
  };
  const tokenId = payload.token_id;
  // Primary field as decided by the DB; fall back for pre-migration payloads.
  const primaryFieldId = isHelperFieldUuid(payload.field_id)
    ? payload.field_id
    : grantedFieldIds[0];
  const issuedFieldIds = helperFieldIdsFromPayload({
    field_id: primaryFieldId,
    field_ids: payload.field_ids ?? grantedFieldIds,
  });
  let revealExpiresAt: string | undefined;
  if (tokenId && access.session?.user.id) {
    const sealed = await upsertHelperTokenReveal({
      userId: access.session.user.id,
      tokenId,
      tournamentId,
      fieldId: primaryFieldId,
      label: normalizedLabel,
      plaintext,
      accessExpiresAt,
    });
    if ("revealExpiresAt" in sealed) {
      revealExpiresAt = sealed.revealExpiresAt;
    }
  }
  revalidateControl(tournamentId);

  return {
    error: null,
    accessUrl: buildHelperAccessUrl(await requestOrigin(), plaintext),
    tokenId,
    fieldId: primaryFieldId,
    fieldIds: issuedFieldIds,
    label: normalizedLabel,
    expiresAt: accessExpiresAt,
    revealExpiresAt,
  };
}

export async function renewHelperTokenAction(
  tournamentId: string,
  tokenId: string,
  expiresInHours: number = 12,
): Promise<HelperTokenIssueResult> {
  const access = await requireControlAccess();
  if (access.error) {
    return { error: access.error };
  }

  const serviceGate = requireHelperServiceForIssuance();
  if (serviceGate) {
    return serviceGate;
  }

  if (!isUuid(tournamentId) || !isUuid(tokenId)) {
    return { error: "Ungültiger Helfer-Zugang." };
  }

  const editable = await requireEditableTournament(tournamentId);
  if (editable.error) {
    return { error: editable.error };
  }

  const plaintext = generateHelperToken();
  const expiresAt = helperExpiryDate(normalizeHelperExpiryHours(expiresInHours));
  const accessExpiresAt = expiresAt.toISOString();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("renew_tournament_helper_token", {
    p_token_id: tokenId,
    p_new_token_hash: hashHelperToken(plaintext),
    p_expires_at: accessExpiresAt,
  });

  if (error) {
    return {
      error: rpcErrorMessage(error, "Der Helfer-Zugang konnte nicht erneuert werden."),
    };
  }

  const payload = (data ?? {}) as {
    token_id?: string;
    field_id?: string;
    field_ids?: unknown;
    label?: string;
  };
  const newTokenId = payload.token_id;
  let revealExpiresAt: string | undefined;
  if (newTokenId && payload.field_id && payload.label && access.session?.user.id) {
    const sealed = await upsertHelperTokenReveal({
      userId: access.session.user.id,
      tokenId: newTokenId,
      tournamentId,
      fieldId: payload.field_id,
      label: payload.label,
      plaintext,
      accessExpiresAt,
      invalidateTokenIds: [tokenId],
    });
    if ("revealExpiresAt" in sealed) {
      revealExpiresAt = sealed.revealExpiresAt;
    }
  } else if (access.session?.user.id) {
    await invalidateHelperTokenReveals({
      userId: access.session.user.id,
      tokenIds: [tokenId],
    });
  }
  revalidateControl(tournamentId);

  return {
    error: null,
    accessUrl: buildHelperAccessUrl(await requestOrigin(), plaintext),
    tokenId: newTokenId,
    fieldId: payload.field_id,
    fieldIds: payload.field_id ? helperFieldIdsFromPayload(payload) : undefined,
    label: payload.label,
    expiresAt: accessExpiresAt,
    revealExpiresAt,
  };
}

export async function revokeHelperTokenAction(
  tournamentId: string,
  tokenId: string,
): Promise<HelperTokenSimpleResult> {
  const access = await requireControlAccess();
  if (access.error) {
    return { error: access.error };
  }

  if (!isUuid(tournamentId) || !isUuid(tokenId)) {
    return { error: "Ungültiger Helfer-Zugang." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_tournament_helper_token", {
    p_token_id: tokenId,
  });

  if (error) {
    return {
      error: rpcErrorMessage(error, "Der Helfer-Zugang konnte nicht widerrufen werden."),
    };
  }

  if (access.session?.user.id) {
    await invalidateHelperTokenReveals({
      userId: access.session.user.id,
      tokenIds: [tokenId],
    });
  }

  revalidateControl(tournamentId);
  return { error: null };
}

export async function revokeAllHelperTokensAction(
  tournamentId: string,
): Promise<HelperTokenSimpleResult> {
  const access = await requireControlAccess();
  if (access.error) {
    return { error: access.error };
  }

  if (!isUuid(tournamentId)) {
    return { error: "Ungültiges Turnier." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("revoke_all_tournament_helper_tokens", {
    p_tournament_id: tournamentId,
  });

  if (error) {
    return {
      error: rpcErrorMessage(error, "Die Helfer-Zugänge konnten nicht deaktiviert werden."),
    };
  }

  const payload = (data ?? {}) as { revoked_tokens?: number };
  if (access.session?.user.id) {
    await invalidateHelperTokenReveals({
      userId: access.session.user.id,
      tournamentId,
    });
  }
  revalidateControl(tournamentId);
  return { error: null, revokedTokens: payload.revoked_tokens ?? 0 };
}

/**
 * Admin read of helper tokens for a tournament. Never selects `token_hash`;
 * RLS limits rows to schedule/results/tournaments managers.
 */
export async function listHelperTokens(
  tournamentId: string,
): Promise<{ tokens: HelperTokenSummary[]; error: string | null }> {
  const access = await requireControlAccess();
  if (access.error) {
    return { tokens: [], error: access.error };
  }

  if (!isUuid(tournamentId)) {
    return { tokens: [], error: "Ungültiges Turnier." };
  }

  const supabase = await createClient();
  const baseColumns =
    "id, field_id, label, expires_at, last_used_at, revoked_at, created_at";
  // Multi-field: embed granted fields from the join table. If the migration is
  // not applied (relationship missing), fall back to the single-field columns.
  const withFields = await supabase
    .from("tournament_helper_tokens")
    .select(`${baseColumns}, tournament_helper_token_fields(field_id)`)
    .eq("tournament_id", tournamentId)
    .order("created_at", { ascending: false });
  const plain = withFields.error
    ? await supabase
        .from("tournament_helper_tokens")
        .select(baseColumns)
        .eq("tournament_id", tournamentId)
        .order("created_at", { ascending: false })
    : null;
  const data = (plain ? plain.data : withFields.data) as
    | Array<
        Record<string, unknown> & {
          tournament_helper_token_fields?: Array<{ field_id: unknown }> | null;
        }
      >
    | null;
  const error = plain ? plain.error : withFields.error;

  if (error) {
    const missing = messageForMissingMigration(
      error,
      HELPER_TOKENS_MIGRATION_UNAVAILABLE_MESSAGE,
    );
    return {
      tokens: [],
      error: missing ?? toUserFacingDbError("Helfer-Zugänge konnten nicht geladen werden.", error),
    };
  }

  const now = Date.now();
  const warnMs = 60 * 60 * 1000;
  const tokens = (data ?? []).map((row) => {
    const expiresAt = String(row.expires_at);
    const revokedAt = row.revoked_at ? String(row.revoked_at) : null;
    const expiresMs = Date.parse(expiresAt);
    const state: HelperTokenSummary["state"] = revokedAt
      ? "revoked"
      : expiresMs <= now
        ? "expired"
        : expiresMs - now <= warnMs
          ? "expiring"
          : "active";
    const fieldId = String(row.field_id);
    const fieldIds = helperFieldIdsFromPayload({
      field_id: fieldId,
      field_ids: (row.tournament_helper_token_fields ?? []).map((entry) =>
        String(entry.field_id),
      ),
    });
    return {
      id: String(row.id),
      fieldId,
      fieldIds,
      label: String(row.label),
      expiresAt,
      lastUsedAt: row.last_used_at ? String(row.last_used_at) : null,
      revokedAt,
      createdAt: String(row.created_at),
      state,
    };
  });

  return { tokens, error: null };
}

/**
 * Metadata-only list of tokens that still have a temporary admin redisplay
 * window in the sealed HttpOnly cookie (no plaintext returned).
 */
export async function listHelperTokenRevealsAction(
  tournamentId: string,
): Promise<{ reveals: HelperTokenRevealSummary[]; error: string | null }> {
  const access = await requireControlAccess();
  if (access.error || !access.session) {
    return { reveals: [], error: access.error ?? "Bitte zuerst anmelden." };
  }
  if (!isUuid(tournamentId)) {
    return { reveals: [], error: "Ungültiges Turnier." };
  }
  const reveals = await listHelperTokenRevealSummaries({
    userId: access.session.user.id,
    tournamentId,
  });
  return { reveals, error: null };
}

/**
 * Re-display QR/link for an issued token while the absolute 30-minute window
 * is open. Re-checks RBAC and that the DB token is still active. Does not mint
 * a new token and does not extend the reveal deadline.
 */
export async function revealHelperTokenAccessAction(
  tournamentId: string,
  tokenId: string,
): Promise<HelperTokenIssueResult> {
  const access = await requireControlAccess();
  if (access.error || !access.session) {
    return { error: access.error ?? "Bitte zuerst anmelden." };
  }
  if (!isUuid(tournamentId) || !isUuid(tokenId)) {
    return { error: "Ungültiger Helfer-Zugang." };
  }

  const sealed = await readHelperTokenRevealPlaintext({
    userId: access.session.user.id,
    tournamentId,
    tokenId,
  });
  if (!sealed) {
    return {
      error:
        "Die temporäre QR-Anzeige ist abgelaufen oder nicht mehr verfügbar. Bitte den Zugang erneuern, um einen neuen Link zu erzeugen.",
    };
  }

  const supabase = await createClient();
  const withFields = await supabase
    .from("tournament_helper_tokens")
    .select("id, field_id, label, expires_at, revoked_at, tournament_helper_token_fields(field_id)")
    .eq("id", tokenId)
    .eq("tournament_id", tournamentId)
    .maybeSingle();
  const plain = withFields.error
    ? await supabase
        .from("tournament_helper_tokens")
        .select("id, field_id, label, expires_at, revoked_at")
        .eq("id", tokenId)
        .eq("tournament_id", tournamentId)
        .maybeSingle()
    : null;
  const data = (plain ? plain.data : withFields.data) as
    | (Record<string, unknown> & {
        tournament_helper_token_fields?: Array<{ field_id: unknown }> | null;
      })
    | null;
  const error = plain ? plain.error : withFields.error;

  if (error) {
    return {
      error: toUserFacingDbError(
        "Der Helfer-Zugang konnte nicht geprüft werden.",
        error,
      ),
    };
  }
  if (!data || data.revoked_at) {
    await invalidateHelperTokenReveals({
      userId: access.session.user.id,
      tokenIds: [tokenId],
    });
    return { error: "Der Helfer-Zugang wurde widerrufen." };
  }
  if (Date.parse(String(data.expires_at)) <= Date.now()) {
    await invalidateHelperTokenReveals({
      userId: access.session.user.id,
      tokenIds: [tokenId],
    });
    return { error: "Der Helfer-Zugang ist abgelaufen." };
  }

  const fieldId = String(data.field_id);
  const fieldIds = helperFieldIdsFromPayload({
    field_id: fieldId,
    field_ids: (data.tournament_helper_token_fields ?? []).map((entry) =>
      String(entry.field_id),
    ),
  });

  return {
    error: null,
    accessUrl: buildHelperAccessUrl(await requestOrigin(), sealed.plaintext),
    tokenId: sealed.tokenId,
    fieldId,
    fieldIds,
    label: String(data.label),
    expiresAt: String(data.expires_at),
    revealExpiresAt: sealed.revealExpiresAt,
  };
}
