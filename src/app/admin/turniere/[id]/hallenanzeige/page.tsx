import type { Metadata } from "next";
import { HallDisplay } from "@/components/admin/control/HallDisplay";
import { getPublicLiveSnapshotById } from "@/lib/db/public-live-snapshot";
import { toPublicLiveWire } from "@/lib/live/public-live-wire";
import { requirePagePermission } from "@/lib/rbac/page-access";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hallenanzeige", robots: { index: false, follow: false } };

export default async function HallDisplayPage({ params }: { params: Promise<{id:string}> }) {
  await requirePagePermission("tournaments.view");
  const { id } = await params;
  let initial = null;
  try {
    const snapshot = await getPublicLiveSnapshotById(id);
    if (snapshot) initial = toPublicLiveWire(snapshot);
  } catch {
    // The isolated board starts with an explicit unavailable state and retries
    // through the same public, cached snapshot transport as the spectator page.
  }
  return <HallDisplay initial={initial} tournamentId={id.toLowerCase()} serverNowIso={new Date().toISOString()} protectedPreview={process.env.VERCEL_ENV === "preview"} />;
}
