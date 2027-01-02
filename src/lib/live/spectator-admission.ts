import { createHmac, timingSafeEqual } from "node:crypto";

export const SPECTATOR_COOKIE = "vfl_spectator_lease";
export const ADMISSION_PATH = "/live/einlass";
export const LEASE_SECONDS = 300;
export const LEASE_GRACE_SECONDS = 120;
export const RENEW_WHEN_REMAINING_SECONDS = 150;
export type SpectatorLimit = 50 | 100 | 150;
export type SpectatorLease = { id: string; expiresAt: number };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Unset = existing normal behavior. An invalid configured value fails closed.
export function parseSpectatorLimit(value: string | undefined): SpectatorLimit | 0 | null {
  if (value === undefined) return null;
  if (value === "50" || value === "100" || value === "150") return Number(value) as SpectatorLimit;
  return 0;
}
export function spectatorAdmissionConfig() {
  const limit = parseSpectatorLimit(process.env.SPECTATOR_ADMISSION_LIMIT);
  const secret = process.env.SPECTATOR_ADMISSION_SECRET;
  return { limit, secret: secret && secret.length >= 32 ? secret : null };
}
export function isAdmissionPath(path: string) {
  return path === ADMISSION_PATH || path === ADMISSION_PATH + "/";
}
export function isSpectatorLivePath(path: string) {
  return /^\/live(?:\/|$)/i.test(path) && !isAdmissionPath(path);
}
export function isSpectatorSnapshotPath(path: string) {
  return /^\/live\/snapshot(?:\/|$)/i.test(path);
}
// The initial controlled pilot opens only /live, NOT /turniere or other
// public tournament details. No arbitrary redirect destination is accepted.
export function spectatorReturnPath(value: string | null | undefined) {
  const candidate = value ?? "";
  if (candidate.length > 200 || !/^\/live(?:\/[a-zA-Z0-9_-]+)?\/?$/.test(candidate) ||
      isAdmissionPath(candidate) || isSpectatorSnapshotPath(candidate)) return "/live";
  return candidate;
}
export function admissionHref(path: string) {
  return ADMISSION_PATH + "?next=" + encodeURIComponent(spectatorReturnPath(path));
}
function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update("vfl-spectator-v1:" + payload).digest("base64url");
}
export function signSpectatorLease(lease: SpectatorLease, secret: string): string {
  const payload = lease.id + "." + lease.expiresAt;
  return payload + "." + signature(payload, secret);
}
export function verifySpectatorLease(raw: string | null | undefined, secret: string | null,
  now = Math.floor(Date.now()/1000), grace = 0): SpectatorLease | null {
  if (!raw || !secret || raw.length > 128) return null;
  const [id, expiry, sig, ...extra] = raw.split(".");
  if (!id || !expiry || !sig || extra.length || !uuid.test(id) ||
      !/^\d{10}$/.test(expiry) || !/^[A-Za-z0-9_-]{43}$/.test(sig)) return null;
  const expiresAt = Number(expiry);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now-grace || expiresAt > now+LEASE_SECONDS+60) return null;
  const expected = signature(id + "." + expiry,secret);
  if (!timingSafeEqual(Buffer.from(sig),Buffer.from(expected))) return null;
  return {id,expiresAt};
}
export function spectatorLeaseAllows(raw: string | undefined) {
  const {limit,secret} = spectatorAdmissionConfig();
  return limit === null || (limit > 0 && !!verifySpectatorLease(raw,secret));
}
export const spectatorNoStore = {
  "Cache-Control":"private, no-store, max-age=0",
  "Vercel-CDN-Cache-Control":"no-store",
  "CDN-Cache-Control":"no-store",
  "X-Content-Type-Options":"nosniff",
};
