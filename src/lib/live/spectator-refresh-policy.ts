export const SPECTATOR_IDLE_MS = 5 * 60_000;
export const SPECTATOR_MIN_REFRESH_MS = 10_000;
export const ADMITTED_MIN_REFRESH_MS = 60_000;
export const PILOT_MIN_REFRESH_MS = 2_000;

export function spectatorRefreshAllowed(now: number, lastRequestAt: number,
  visible: boolean, online: boolean, fastPilot = false, admissionLimited = false): boolean {
  return visible && online && now - lastRequestAt >= (admissionLimited ? ADMITTED_MIN_REFRESH_MS : fastPilot ? PILOT_MIN_REFRESH_MS : SPECTATOR_MIN_REFRESH_MS);
}

/** One pending upstream request per distinct key per runtime instance. */
export function coalesce<K, T>(inflight: Map<K, Promise<T>>, key: K, read: () => Promise<T>): Promise<T> {
  const prior = inflight.get(key);
  if (prior) return prior;
  const request = read();
  inflight.set(key, request);
  const clear = () => { if (inflight.get(key) === request) inflight.delete(key); };
  void request.then(clear, clear);
  return request;
}

/** Failure backoff: no retry storms; honor Retry-After even if longer. */
export function spectatorRetryDelay(failures: number, retryAfter: string | null, now: number, random = Math.random()): number {
  const exponential = Math.min(300_000, 60_000 * 2 ** Math.max(0, failures - 1));
  const seconds = retryAfter && /^\d+$/.test(retryAfter.trim()) ? Number(retryAfter) * 1000 : NaN;
  const dateDelay = retryAfter && !Number.isFinite(seconds) ? Date.parse(retryAfter) - now : NaN;
  const requested = Number.isFinite(seconds) ? seconds : Number.isFinite(dateDelay) ? dateDelay : 0;
  return Math.max(exponential, requested) + Math.floor(Math.max(0, Math.min(1, random)) * 15_000);
}

/** The short-lived one-field pilot keeps passive visible spectators updated. */
export function spectatorPollingDelay(pilot: boolean, random = Math.random(), fastPilot = false, admissionLimited = false): number {
  if (admissionLimited) return 90_000 + Math.floor(Math.max(0, Math.min(1, random)) * 30_000);
  if (pilot && fastPilot) return 2_500 + Math.floor(Math.max(0, Math.min(1, random)) * 500);
  return (pilot ? 15_000 : 60_000) + Math.floor(Math.max(0, Math.min(1, random)) * (pilot ? 5_000 : 15_000));
}

export function spectatorShouldIdle(hall: boolean, pilot: boolean): boolean {
  return !hall && !pilot;
}
