import "server-only";

import { NextResponse } from "next/server";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import {
  HELPER_SESSION_TTL_SECONDS,
  hashHelperToken,
  helperLandingPath,
  isValidHelperTokenFormat,
} from "@/lib/control/helper-tokens";
import { helperFieldIdsFromPayload } from "@/lib/control/helper-field-access";
import {
  consumeHelperExchangeAttempt,
  hashHelperSessionSecret,
  newHelperSessionSecret,
  writeHelperSessionCookie,
} from "@/lib/control/helper-session";
import {
  alignHelperSessionToTokenExpiry,
  loadHelperTokenAccessWindow,
} from "@/lib/control/helper-session-align";
import { secondsUntilHelperExpiry } from "@/lib/control/helper-access-lifetime";

/**
 * Release 7.1B / 7.1.1 — exchange a reusable helper link/QR token for an
 * HttpOnly session. The same plaintext token may be exchanged repeatedly until
 * the admin-chosen absolute expiry (or revoke/renew). Never logs the token.
 */

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function clientIdentifier(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]!.trim();
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(request: Request) {
  const limit = consumeHelperExchangeAttempt(clientIdentifier(request));
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "Zu viele Versuche. Bitte später erneut versuchen." },
      {
        status: 429,
        headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Ungültige Anfrage." },
      { status: 400, headers: NO_STORE },
    );
  }

  const token =
    body && typeof body === "object" && "token" in body
      ? (body as { token: unknown }).token
      : null;

  if (!isValidHelperTokenFormat(token)) {
    return NextResponse.json(
      { ok: false, error: "Der Helfer-Link ist ungültig." },
      { status: 400, headers: NO_STORE },
    );
  }

  const admin = createServiceRoleClientIfConfigured();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Der Helfer-Dienst ist derzeit nicht verfügbar." },
      { status: 503, headers: NO_STORE },
    );
  }

  const sessionSecret = newHelperSessionSecret();

  const sessionHash = hashHelperSessionSecret(sessionSecret);
  const { data, error } = await admin.rpc("exchange_tournament_helper_token", {
    p_token_hash: hashHelperToken(token),
    p_session_hash: sessionHash,
    // Request the RPC upper clamp; then align to the token's absolute expires_at.
    p_session_ttl_seconds: HELPER_SESSION_TTL_SECONDS,
  });

  const payload = (data ?? null) as {
    field_id?: string;
    field_ids?: unknown;
    token_id?: string;
    expires_at?: string;
    token_expires_at?: string;
  } | null;

  if (error || !payload?.field_id || !payload.token_id) {
    return NextResponse.json(
      {
        ok: false,
        error: "Der Helfer-Link ist ungültig, abgelaufen oder widerrufen.",
      },
      { status: 401, headers: NO_STORE },
    );
  }

  const grantedFieldIds = helperFieldIdsFromPayload(payload);

  // Prefer absolute token window (table SELECT or RPC token_expires_at after
  // prepared migration). Fall back to session expires_at from current RPC.
  const access = await loadHelperTokenAccessWindow(admin, payload.token_id);
  const cookieExpiresAt =
    access && !access.revokedAt && Date.parse(access.expiresAt) > Date.now()
      ? access.expiresAt
      : payload.token_expires_at && Date.parse(payload.token_expires_at) > Date.now()
        ? payload.token_expires_at
        : payload.expires_at && Date.parse(payload.expires_at) > Date.now()
          ? payload.expires_at
          : null;

  if (!cookieExpiresAt) {
    return NextResponse.json(
      {
        ok: false,
        error: "Der Helfer-Link ist ungültig, abgelaufen oder widerrufen.",
      },
      { status: 401, headers: NO_STORE },
    );
  }

  await writeHelperSessionCookie(
    sessionSecret,
    Math.max(60, secondsUntilHelperExpiry(cookieExpiresAt)),
  );

  if (access && !access.revokedAt) {
    await alignHelperSessionToTokenExpiry(admin, sessionHash, access, {
      refreshCookieSecret: sessionSecret,
    });
  }

  return NextResponse.json(
    {
      ok: true,
      redirectTo: helperLandingPath(grantedFieldIds, payload.field_id),
    },
    { headers: NO_STORE },
  );
}
