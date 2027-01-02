import { getPublicLiveSnapshotById, getPublicLiveOverviewSnapshot } from "@/lib/db/public-live-snapshot";
import { isPilotTournament } from "@/lib/live/smart-match-center";
import { toPublicLiveWire } from "@/lib/live/public-live-wire";
import type { NextRequest } from "next/server";
import { SPECTATOR_COOKIE, spectatorAdmissionConfig, spectatorLeaseAllows, spectatorNoStore } from "@/lib/live/spectator-admission";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const noStore = { "Cache-Control": "private, no-store", "Vercel-CDN-Cache-Control": "no-store" };
const successHeaders = {
  "Cache-Control": "public, max-age=0, must-revalidate",
  "Vercel-CDN-Cache-Control": "public, s-maxage=15",
  "CDN-Cache-Control": "public, s-maxage=15",
  "X-Content-Type-Options": "nosniff",
};

// Pure public GET. The same anonymous, publication-gated snapshot as the SSR
// page. No cookies, authentication, helper writes or request-specific data.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admissionEnabled = spectatorAdmissionConfig().limit !== null;
  if (admissionEnabled && !spectatorLeaseAllows(request.cookies.get(SPECTATOR_COOKIE)?.value))
    return Response.json({error:"spectator_admission_required"},{status:429,headers:{...spectatorNoStore,"Retry-After":"60","X-VfL-Spectator-Admission":"required"}});
  const { id } = await params;
  try {
    const snapshot = id === "overview" ? await getPublicLiveOverviewSnapshot() : await getPublicLiveSnapshotById(id);
    if (!snapshot) return Response.json({ error: "not_found" }, { status: 404, headers: noStore });
    const headers = admissionEnabled ? spectatorNoStore : isPilotTournament(id.toLowerCase()) ? { ...successHeaders, "Vercel-CDN-Cache-Control": "public, s-maxage=2", "CDN-Cache-Control": "public, s-maxage=2" } : successHeaders;
    return Response.json(toPublicLiveWire(snapshot), { headers });
  } catch {
    return Response.json({ error: "temporarily_unavailable" }, { status: 503,
      headers: { ...noStore, "Retry-After": "60" } });
  }
}
