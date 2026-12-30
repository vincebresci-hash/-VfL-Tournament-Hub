/**
 * Batch fresh authorization checks without caching a previous decision.
 * A request arriving after a batch is dispatched MUST wait for a new read.
 * Bounded waiters, bounded distinct IDs per query, one query per instance.
 */
export function createFreshPublicationBatcher(
  read: (ids: string[]) => Promise<Map<string, string>>,
  options = { windowMs: 5, maxPending: 2048, maxKeys: 32, maxQueueMs: 5000 },
): (id: string) => Promise<string | null> {
  type Waiter = {
    id: string;
    resolve: (value: string | null) => void;
    reject: (error: unknown) => void;
    timeout: ReturnType<typeof setTimeout>;
  };
  const pending: Waiter[] = [];
  let running = false;
  let scheduled: ReturnType<typeof setTimeout> | undefined;

  function schedule() {
    if (running || scheduled !== undefined || pending.length === 0) return;
    scheduled = setTimeout(() => {
      scheduled = undefined;
      void drain();
    }, options.windowMs);
  }

  async function drain() {
    if (running || pending.length === 0) return;
    running = true;
    const ids = new Set<string>();
    let count = 0;
    for (const waiter of pending) {
      if (!ids.has(waiter.id) && ids.size >= options.maxKeys) break;
      ids.add(waiter.id);
      count++;
    }
    // Detach every waiter BEFORE the database read starts. No late arrivals
    // can join this batch, including while its result is in flight.
    const batch = pending.splice(0, count);
    for (const waiter of batch) clearTimeout(waiter.timeout);
    try {
      const decisions = await read([...ids]);
      for (const waiter of batch) waiter.resolve(decisions.get(waiter.id) ?? null);
    } catch (error) {
      for (const waiter of batch) waiter.reject(error);
    } finally {
      running = false;
      schedule();
    }
  }

  return (id) => new Promise<string | null>((resolve, reject) => {
    if (pending.length >= options.maxPending) {
      reject(new Error("Public live publication queue full"));
      return;
    }
    const waiter: Waiter = {
      id, resolve, reject,
      timeout: setTimeout(() => {
        const index = pending.indexOf(waiter);
        if (index >= 0) {
          pending.splice(index, 1);
          reject(new Error("Public live publication queue timeout"));
        }
      }, options.maxQueueMs),
    };
    pending.push(waiter);
    schedule();
  });
}
