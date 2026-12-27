export const SPECTATOR_IDLE_MS = 5 * 60_000;
export const SPECTATOR_MIN_REFRESH_MS = 10_000;

export function spectatorRefreshAllowed(now: number, lastRequestAt: number,
  visible: boolean, online: boolean): boolean {
  return visible && online && now - lastRequestAt >= SPECTATOR_MIN_REFRESH_MS;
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
