import { loadHelperTableSnapshot } from "@/lib/db/helper-table-snapshot";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = {
  "Cache-Control": "private, no-store",
  "Vercel-CDN-Cache-Control": "no-store",
  "CDN-Cache-Control": "no-store",
  "Vary": "Cookie",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

// No tournament ID or token from the client: scope is derived from the helper session.
export async function GET() {
  try {
    const result = await loadHelperTableSnapshot();
    if (result.kind === "invalid") return Response.json({ error: "invalid_access" }, { status: 401, headers });
    if (result.kind === "ready") return Response.json(result.snapshot, { headers });
  } catch {
    // Keep details server-side and let the client retain its last good table.
  }
  return Response.json({ error: "temporarily_unavailable" }, { status: 503,
    headers: { ...headers, "Retry-After": "60" } });
}
