import "server-only";

import { cookies } from "next/headers";
import {
  generateSecureAccessToken,
  hashRateLimitIdentifier,
  hashSecureAccessToken,
  isValidSecureAccessTokenFormat,
} from "@/lib/cancellations/tokens";
import {
  HELPER_SESSION_COOKIE,
  HELPER_SESSION_TTL_SECONDS,
} from "@/lib/control/helper-tokens";

/**
 * Release 7.1B — helper session cookie handling (server only).
 *
 * The cookie carries a random session secret. Only its SHA-256 hash is stored
 * in `tournament_helper_sessions`. HttpOnly + SameSite=Lax + path=/ ; Secure in
 * production. Never log the secret or the exchanged token.
 */

export function newHelperSessionSecret() {
  return generateSecureAccessToken();
}

export function hashHelperSessionSecret(secret: string) {
  return hashSecureAccessToken(secret);
}

export async function readHelperSessionSecret(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(HELPER_SESSION_COOKIE)?.value;
  if (!value || !isValidSecureAccessTokenFormat(value)) {
    return null;
  }
  return value;
}

/** Hash of the current cookie secret, or null when absent/malformed. */
export async function readHelperSessionHash(): Promise<string | null> {
  const secret = await readHelperSessionSecret();
  return secret ? hashHelperSessionSecret(secret) : null;
}

export async function writeHelperSessionCookie(
  secret: string,
  maxAgeSeconds: number = HELPER_SESSION_TTL_SECONDS,
) {
  const store = await cookies();
  store.set(HELPER_SESSION_COOKIE, secret, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(60, Math.floor(maxAgeSeconds)),
  });
}

export async function clearHelperSessionCookie() {
  const store = await cookies();
  store.set(HELPER_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

// ---------------------------------------------------------------------------
// Simple in-memory rate limit for the token exchange endpoint.
// Per server instance only (best effort); the token itself is 256-bit random,
// so this is defense-in-depth against noisy clients, not the primary control.
// ---------------------------------------------------------------------------

const EXCHANGE_WINDOW_MS = 10 * 60 * 1000;
const EXCHANGE_MAX_ATTEMPTS = 20;
const EXCHANGE_MAX_TRACKED_KEYS = 5_000;

type RateEntry = { count: number; resetAt: number };

const exchangeAttempts = new Map<string, RateEntry>();

function pruneExchangeAttempts(now: number) {
  if (exchangeAttempts.size < EXCHANGE_MAX_TRACKED_KEYS) {
    return;
  }
  for (const [key, entry] of exchangeAttempts) {
    if (entry.resetAt <= now) {
      exchangeAttempts.delete(key);
    }
  }
  if (exchangeAttempts.size >= EXCHANGE_MAX_TRACKED_KEYS) {
    exchangeAttempts.clear();
  }
}

/**
 * Registers one exchange attempt for `identifier` (e.g. client IP).
 * The identifier is hashed before it is used as a map key.
 */
export function consumeHelperExchangeAttempt(
  identifier: string,
  now: number = Date.now(),
): { allowed: boolean; retryAfterSeconds: number } {
  pruneExchangeAttempts(now);
  const key = hashRateLimitIdentifier(identifier || "unknown");
  const existing = exchangeAttempts.get(key);

  if (!existing || existing.resetAt <= now) {
    exchangeAttempts.set(key, { count: 1, resetAt: now + EXCHANGE_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  existing.count += 1;
  if (existing.count > EXCHANGE_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetHelperExchangeRateLimitForTests() {
  exchangeAttempts.clear();
}
