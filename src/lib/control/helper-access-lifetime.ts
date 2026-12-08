/**
 * Release 7.1.1 — pure helpers for helper-access remaining lifetime UI.
 * Countdown/progress are derived from server-confirmed token timestamps only.
 */

export type HelperAccessUrgency = "ok" | "warn" | "critical" | "expired";

export const HELPER_ACCESS_WARN_MS = 60 * 60 * 1000;
export const HELPER_ACCESS_CRITICAL_MS = 15 * 60 * 1000;

/** Max cookie / client alignment window (matches HELPER_MAX_EXPIRY_HOURS). */
export const HELPER_ACCESS_MAX_COOKIE_SECONDS = 72 * 60 * 60;

/** RPC exchange clamp upper bound (existing DB contract). */
export const HELPER_EXCHANGE_RPC_MAX_TTL_SECONDS = 24 * 60 * 60;

export function helperAccessRemainingMs(
  expiresAtIso: string,
  nowMs: number = Date.now(),
): number {
  const expires = Date.parse(expiresAtIso);
  if (!Number.isFinite(expires)) return 0;
  return Math.max(0, expires - nowMs);
}

export function helperAccessUrgency(remainingMs: number): HelperAccessUrgency {
  if (remainingMs <= 0) return "expired";
  if (remainingMs <= HELPER_ACCESS_CRITICAL_MS) return "critical";
  if (remainingMs <= HELPER_ACCESS_WARN_MS) return "warn";
  return "ok";
}

export function helperAccessProgressRatio(
  createdAtIso: string,
  expiresAtIso: string,
  nowMs: number = Date.now(),
): number {
  const created = Date.parse(createdAtIso);
  const expires = Date.parse(expiresAtIso);
  if (!Number.isFinite(created) || !Number.isFinite(expires) || expires <= created) {
    return 0;
  }
  const total = expires - created;
  const remaining = Math.max(0, expires - nowMs);
  return Math.min(1, Math.max(0, remaining / total));
}

export function formatHelperCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
}

export function formatHelperExpiresBerlin(expiresAtIso: string): string {
  const date = new Date(expiresAtIso);
  if (Number.isNaN(date.getTime())) return "–";
  return date.toLocaleString("de-DE", {
    timeZone: "Europe/Berlin",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function helperAccessStatusLabel(urgency: HelperAccessUrgency): string {
  switch (urgency) {
    case "expired":
      return "Zugang abgelaufen";
    case "critical":
      return "Zugang läuft bald ab";
    case "warn":
      return "Zugang endet innerhalb einer Stunde";
    default:
      return "Helfer-Zugang aktiv";
  }
}

export function secondsUntilHelperExpiry(
  expiresAtIso: string,
  nowMs: number = Date.now(),
): number {
  return Math.max(
    0,
    Math.min(
      HELPER_ACCESS_MAX_COOKIE_SECONDS,
      Math.floor(helperAccessRemainingMs(expiresAtIso, nowMs) / 1000),
    ),
  );
}
