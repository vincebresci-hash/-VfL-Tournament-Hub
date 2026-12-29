import { performance } from "node:perf_hooks";

type Sample = { ms: number; status: number; stamp: string | null; error: string | null };

function requireIsolatedRunner() {
  if (process.env.GITHUB_ACTIONS !== "true") throw new Error("Release 7.2 origin load is GitHub CI only");
  for (const key of ["SUPABASE_ACCESS_TOKEN", "SUPABASE_DB_PASSWORD", "DATABASE_URL"]) {
    if (process.env[key]) throw new Error("Hosted database environment detected");
  }
  const database = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  const app = new URL(process.env.E2E_BASE_URL ?? "http://localhost:3000");
  if (!["http://localhost:54321", "http://127.0.0.1:54321"].includes(database.origin) ||
      !["http://localhost:3000", "http://127.0.0.1:3000"].includes(app.origin) ||
      database.username || database.password || app.username || app.password) {
    throw new Error("Release 7.2 refuses non-local endpoints");
  }
}

function percentile(values: number[], p: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * p) - 1] ?? 0;
}

/** All traffic is directed at the isolated runner's built Next.js origin.
 * No CDN, no hosted Supabase, no browser/production load. A deliberately
 * conservative origin-only stress test (all requests in a wave started together).
 */
export async function runIsolatedOriginLoad(publicId: string, record: (name: string, values: Record<string, unknown>) => void) {
  requireIsolatedRunner();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(publicId)) {
    throw new Error("Unexpected synthetic tournament ID");
  }
  const url = new URL(`/live/snapshot/${publicId}`, "http://127.0.0.1:3000");
  const failures: string[] = [];
  for (const viewers of [500, 750, 1000]) {
    // Start just past a cache bucket boundary to cover origin regeneration.
    // The previous wave must have settled before this one begins.
    await new Promise(resolve => setTimeout(resolve, 30_000 - (Date.now() % 30_000) + 150));
    const waveStarted = performance.now();
    const samples = await Promise.all(Array.from({ length: viewers }, async (): Promise<Sample> => {
      const start = performance.now();
      let status = 0;
      try {
        const response = await fetch(url, {
          redirect: "error", headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(45_000),
        });
        status = response.status;
        const body = await response.text();
        if (status !== 200) return { ms: performance.now() - start, status, stamp: null, error: "http" };
        const snapshot = JSON.parse(body);
        const stamp = snapshot.generatedAt;
        if (snapshot.version !== 1 || snapshot.data?.primary?.id !== publicId ||
            snapshot.data?.participants?.length !== 18 || snapshot.data?.stage?.fields?.length !== 3 ||
            snapshot.data?.stage?.matches?.length !== 45 || typeof stamp !== "string" || !Number.isFinite(Date.parse(stamp))) {
          return { ms: performance.now() - start, status, stamp: null, error: "invalid_snapshot" };
        }
        return { ms: performance.now() - start, status, stamp, error: null };
      } catch {
        return { ms: performance.now() - start, status, stamp: null, error: "transport_or_json" };
      }
    }));
    const counts: Record<string, number> = {};
    for (const sample of samples) {
      const key = String(sample.status);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    const successful = samples.filter(s => s.error === null);
    const metrics = {
      scope: "isolated-local-origin-without-CDN", viewers,
      requests: samples.length, success: successful.length,
      statusCodes: counts, errors: samples.length - successful.length,
      distinctSnapshots: new Set(successful.map(s => s.stamp)).size,
      p50Ms: Math.round(percentile(samples.map(s => s.ms), 0.5)),
      p95Ms: Math.round(percentile(samples.map(s => s.ms), 0.95)),
      maxMs: Math.round(Math.max(...samples.map(s => s.ms))),
      totalMs: Math.round(performance.now() - waveStarted),
    };
    record(`release72-origin-load-${viewers}`, metrics);
    console.log("[release72 isolated origin]", JSON.stringify(metrics));
    // Keep all three results even if an earlier wave fails.
    if (metrics.errors > 0) failures.push(`${viewers}: ${metrics.errors} invalid/failed requests`);
    if (metrics.p95Ms > 10_000) failures.push(`${viewers}: p95 ${metrics.p95Ms}ms exceeds proposed 10s origin gate`);
  }
  if (failures.length) throw new Error(`Release 7.2 local load gate failed: ${failures.join("; ")}`);
}
