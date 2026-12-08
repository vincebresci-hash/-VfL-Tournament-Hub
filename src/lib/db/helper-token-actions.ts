"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { requireAnyPermissionAccess } from "@/lib/rbac/action-access";
import { requireEditableTournament } from "@/lib/db/require-editable-tournament";
import { toUserFacingDbError } from "@/lib/db/errors";
import {
  HELPER_TOKENS_MIGRATION_UNAVAILABLE_MESSAGE,
  messageForMissingMigration,
} from "@/lib/control/migration-unavailable";
import { getSiteUrl } from "@/lib/site";
import {
  buildHelperAccessUrl,
  generateHelperToken,
  hashHelperToken,
  helperExpiryDate,
  normalizeHelperExpiryHours,
  normalizeHelperLabel,
} from "@/lib/control/helper-tokens";

/**
 * Release 7.1B — admin helper-token management (server actions).
 *
 * The plaintext token is generated here, returned ONCE to the calling admin
 * (as part of the access URL) and never stored or logged. Only the SHA-256
 * hash reaches the database via SECURITY DEFINER RPCs, which re-check RBAC.
 */

export type HelperTokenSummary = {
  id: string;
  fieldId: string;
  label: string;
  expiresAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  /** active | expired | revoked — derived server-side at read time. */
  state: "active" | "expired" | "revoked";
};

export type HelperTokenIssueResult = {
  error: string | null;
  /** Present only in the response of issue/renew; never retrievable later. */
  accessUrl?: string;
  tokenId?: string;
  fieldId?: string;
  label?: string;
  expiresAt?: string;
};

export type HelperTokenSimpleResult = {
  error: string | null;
  revokedTokens?: number;
};

const CONTROL_PERMISSIONS = ["results.manage", "schedule.manage"] as const;

/** User-facing copy when this deployment cannot serve helper exchange/mutations. */
export const HELPER_SERVICE_UNAVAILABLE_ADMIN_MESSAGE =
  "Der Helfer-Dienst ist auf dieser Umgebung nicht verfügbar. Es wird kein neuer Zugang erstellt. Bitte die Turnierleitung / den Betrieb informieren (serverseitige Dienstkonfiguration fehlt).";

/**
 * Fail-closed readiness: helper link exchange and field mutations require a
 * server-only service-role client. Never expose the key; only test presence.
 */
export function isHelperServiceConfigured() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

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
  if (message.includes("Token not found")) {
    return "Der Helfer-Zugang wurde nicht gefunden.";
  }
  return toUserFacingDbError(fallback, error);
}

export async function issueHelperTokenAction(
  tournamentId: string,
  fieldId: string,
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

  if (!isUuid(tournamentId) || !isUuid(fieldId)) {
    return { error: "Ungültiges Turnier oder Feld." };
  }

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

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("issue_tournament_helper_token", {
    p_tournament_id: tournamentId,
    p_field_id: fieldId,
    p_label: normalizedLabel,
    p_token_hash: hashHelperToken(plaintext),
    p_expires_at: expiresAt.toISOString(),
  });

  if (error) {
    return {
      error: rpcErrorMessage(error, "Der Helfer-Zugang konnte nicht erstellt werden."),
    };
  }

  const payload = (data ?? {}) as { token_id?: string };
  revalidateControl(tournamentId);

  return {
    error: null,
    accessUrl: buildHelperAccessUrl(await requestOrigin(), plaintext),
    tokenId: payload.token_id,
    fieldId,
    label: normalizedLabel,
    expiresAt: expiresAt.toISOString(),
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

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("renew_tournament_helper_token", {
    p_token_id: tokenId,
    p_new_token_hash: hashHelperToken(plaintext),
    p_expires_at: expiresAt.toISOString(),
  });

  if (error) {
    return {
      error: rpcErrorMessage(error, "Der Helfer-Zugang konnte nicht erneuert werden."),
    };
  }

  const payload = (data ?? {}) as {
    token_id?: string;
    field_id?: string;
    label?: string;
  };
  revalidateControl(tournamentId);

  return {
    error: null,
    accessUrl: buildHelperAccessUrl(await requestOrigin(), plaintext),
    tokenId: payload.token_id,
    fieldId: payload.field_id,
    label: payload.label,
    expiresAt: expiresAt.toISOString(),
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
  const { data, error } = await supabase
    .from("tournament_helper_tokens")
    .select(
      "id, field_id, label, expires_at, last_used_at, revoked_at, created_at",
    )
    .eq("tournament_id", tournamentId)
    .order("created_at", { ascending: false });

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
  const tokens = (data ?? []).map((row) => {
    const expiresAt = String(row.expires_at);
    const revokedAt = row.revoked_at ? String(row.revoked_at) : null;
    const state: HelperTokenSummary["state"] = revokedAt
      ? "revoked"
      : new Date(expiresAt).getTime() <= now
        ? "expired"
        : "active";
    return {
      id: String(row.id),
      fieldId: String(row.field_id),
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
