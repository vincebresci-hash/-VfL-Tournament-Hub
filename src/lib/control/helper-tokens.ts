/**
 * Release 7.1B — helper token primitives (server-safe, no secrets).
 *
 * Reuses the cancellation/secure-access crypto: 256-bit base64url plaintext,
 * SHA-256 hex hash. Only the hash is ever persisted in the DB; plaintext is
 * shown to the admin as QR/link and may be sealed briefly in an admin HttpOnly
 * cookie for temporary redisplay, then exchanged for a helper session cookie.
 *
 * Do not import this module from client components (node:crypto).
 */

import {
  generateSecureAccessToken,
  hashSecureAccessToken,
  isValidSecureAccessTokenFormat,
} from "@/lib/cancellations/tokens";

export const HELPER_SESSION_COOKIE = "vfl_helper_session";

export const HELPER_ACCESS_PATH = "/helper";

export const HELPER_DEFAULT_EXPIRY_HOURS = 12;
export const HELPER_MIN_EXPIRY_HOURS = 1;
export const HELPER_MAX_EXPIRY_HOURS = 72;

/**
 * Session TTL requested from exchange RPC (seconds). The remote RPC still clamps
 * to 300..86400; app code then aligns the session row + cookie to the token's
 * absolute `expires_at` so the admin-chosen access window is authoritative.
 */
export const HELPER_SESSION_TTL_SECONDS = 24 * 60 * 60;

export const HELPER_LABEL_MAX_LENGTH = 80;

export function generateHelperToken() {
  return generateSecureAccessToken();
}

export function hashHelperToken(token: string) {
  return hashSecureAccessToken(token.trim());
}

export function isValidHelperTokenFormat(token: unknown): token is string {
  return typeof token === "string" && isValidSecureAccessTokenFormat(token);
}

/** Clamp requested hours into the allowed window; invalid → default (12h). */
export function normalizeHelperExpiryHours(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) {
    return HELPER_DEFAULT_EXPIRY_HOURS;
  }
  const whole = Math.floor(parsed);
  return Math.min(
    HELPER_MAX_EXPIRY_HOURS,
    Math.max(HELPER_MIN_EXPIRY_HOURS, whole),
  );
}

export function helperExpiryDate(hours: unknown, now: Date = new Date()): Date {
  const normalized = normalizeHelperExpiryHours(hours);
  return new Date(now.getTime() + normalized * 60 * 60 * 1000);
}

export function normalizeHelperLabel(label: unknown): string | null {
  if (typeof label !== "string") {
    return null;
  }
  const trimmed = label.trim().replace(/\s+/g, " ");
  if (!trimmed || trimmed.length > HELPER_LABEL_MAX_LENGTH) {
    return null;
  }
  return trimmed;
}

/**
 * Access URL embedded in QR / print link: `<origin>/helper?token=<plaintext>`.
 * The helper page strips `token` from the address bar right after exchange.
 */
export function buildHelperAccessUrl(origin: string, plaintextToken: string) {
  const base = origin.trim().replace(/\/+$/, "");
  return `${base}${HELPER_ACCESS_PATH}?token=${encodeURIComponent(plaintextToken)}`;
}

export function helperFieldPath(fieldId: string) {
  return `/helper/feld/${fieldId}`;
}

/** Multi-field overview (all granted fields as cards). */
export function helperOverviewPath() {
  return "/helper/uebersicht";
}

/**
 * Post-exchange / session landing: overview when ≥2 fields granted, else the
 * single primary field board (legacy).
 */
export function helperLandingPath(fieldIds: string[] | undefined, primaryFieldId: string) {
  const ids = Array.isArray(fieldIds)
    ? fieldIds.filter((id) => typeof id === "string" && id.length > 0)
    : [];
  if (ids.length > 1) {
    return helperOverviewPath();
  }
  return helperFieldPath(primaryFieldId);
}
