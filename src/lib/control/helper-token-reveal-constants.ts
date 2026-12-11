/**
 * Client-safe constants for the temporary admin helper-token reveal window.
 * No secrets, no node:crypto — safe to import from client components.
 */

/** Absolute temporary redisplay window after issue/renew (not the helper access TTL). */
export const HELPER_TOKEN_REVEAL_MINUTES = 30;

export const HELPER_TOKEN_REVEAL_COOKIE = "vfl_helper_token_reveal";

/** Max sealed entries kept in the admin reveal cookie (cookie size budget). */
export const HELPER_TOKEN_REVEAL_MAX_ENTRIES = 8;

/** Format remaining reveal window as MM:SS (absolute deadline). */
export function formatHelperRevealCountdown(revealExpiresAt: string, nowMs: number = Date.now()) {
  const ms = Math.max(0, Date.parse(revealExpiresAt) - nowMs);
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function helperRevealExpiresAt(createdAt: Date = new Date()) {
  return new Date(createdAt.getTime() + HELPER_TOKEN_REVEAL_MINUTES * 60 * 1000);
}
