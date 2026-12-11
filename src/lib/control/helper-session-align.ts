import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { writeHelperSessionCookie } from "@/lib/control/helper-session";
import { secondsUntilHelperExpiry } from "@/lib/control/helper-access-lifetime";

/**
 * Bind an existing helper session to the token's absolute expires_at.
 *
 * Root cause of premature "Zugang abgelaufen": exchange created
 * session.expires_at = now()+TTL (and cookies capped at 12h), independent of
 * the admin-chosen token window. Aligning never extends past token.expires_at
 * and never revives revoked/expired tokens.
 *
 * Cookie writes are ONLY safe from Route Handlers / Server Actions — never from
 * Server Component SSR (Next.js forbids cookies().set during render).
 */
export type HelperAccessWindow = {
  tokenId: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
};

export async function loadHelperTokenAccessWindow(
  admin: SupabaseClient,
  tokenId: string,
): Promise<HelperAccessWindow | null> {
  const { data, error } = await admin
    .from("tournament_helper_tokens")
    .select("id, created_at, expires_at, revoked_at")
    .eq("id", tokenId)
    .maybeSingle();
  if (error || !data) {
    return null;
  }
  return {
    tokenId: String(data.id),
    createdAt: String(data.created_at),
    expiresAt: String(data.expires_at),
    revokedAt: data.revoked_at ? String(data.revoked_at) : null,
  };
}

export async function alignHelperSessionToTokenExpiry(
  admin: SupabaseClient,
  sessionHash: string,
  access: HelperAccessWindow,
  options: {
    nowMs?: number;
    /** Session secret to refresh cookie maxAge — only from exchange route. */
    refreshCookieSecret?: string | null;
  } = {},
): Promise<
  | { ok: true; expiresAt: string }
  | { ok: false; reason: "expired" | "revoked" | "update-failed" }
> {
  const nowMs = options.nowMs ?? Date.now();
  if (access.revokedAt) {
    return { ok: false, reason: "revoked" };
  }
  if (Date.parse(access.expiresAt) <= nowMs) {
    return { ok: false, reason: "expired" };
  }

  const { error } = await admin
    .from("tournament_helper_sessions")
    .update({ expires_at: access.expiresAt })
    .eq("session_hash", sessionHash)
    .is("revoked_at", null);

  if (error) {
    return { ok: false, reason: "update-failed" };
  }

  if (options.refreshCookieSecret) {
    await writeHelperSessionCookie(
      options.refreshCookieSecret,
      Math.max(60, secondsUntilHelperExpiry(access.expiresAt, nowMs)),
    );
  }

  return { ok: true, expiresAt: access.expiresAt };
}
