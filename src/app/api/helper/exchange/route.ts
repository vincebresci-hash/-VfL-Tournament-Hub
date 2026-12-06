import "server-only";

import { NextResponse } from "next/server";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import {
  HELPER_SESSION_TTL_SECONDS,
  hashHelperToken,
  helperFieldPath,
  isValidHelperTokenFormat,
} from "@/lib/control/helper-tokens";
import {
  consumeHelperExchangeAttempt,
  hashHelperSessionSecret,
  newHelperSessionSecret,
  writeHelperSessionCookie,
} from "@/lib/control/helper-session";

/**
 * Release 7.1B — exchange a one-time helper link token for an HttpOnly session.
 *
 * Never logs or echoes the plaintext token. Responses are intentionally
 * generic on failure so tokens cannot be probed for validity details.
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

  const { data, error } = await admin.rpc("exchange_tournament_helper_token", {
    p_token_hash: hashHelperToken(token),
    p_session_hash: hashHelperSessionSecret(sessionSecret),
    p_session_ttl_seconds: HELPER_SESSION_TTL_SECONDS,
  });

  const payload = (data ?? null) as {
    field_id?: string;
    expires_at?: string;
  } | null;

  if (error || !payload?.field_id) {
    return NextResponse.json(
      {
        ok: false,
        error: "Der Helfer-Link ist ungültig, abgelaufen oder widerrufen.",
      },
      { status: 401, headers: NO_STORE },
    );
  }

  const secondsUntilExpiry = payload.expires_at
    ? Math.floor((new Date(payload.expires_at).getTime() - Date.now()) / 1000)
    : HELPER_SESSION_TTL_SECONDS;

  await writeHelperSessionCookie(
    sessionSecret,
    Math.min(HELPER_SESSION_TTL_SECONDS, Math.max(60, secondsUntilExpiry)),
  );

  return NextResponse.json(
    { ok: true, redirectTo: helperFieldPath(payload.field_id) },
    { headers: NO_STORE },
  );
}
