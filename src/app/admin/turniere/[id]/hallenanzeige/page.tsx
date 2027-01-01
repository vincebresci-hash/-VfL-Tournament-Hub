import type { Metadata } from "next";
import { HallDisplay } from "@/components/admin/control/HallDisplay";
import { readHallUpdate } from "@/lib/db/hall-display-queries";
import { mergeHallUpdate } from "@/lib/control/hall-feed";
import { requirePagePermission } from "@/lib/rbac/page-access";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hallenanzeige", robots: { index: false, follow: false } };

export default async function HallDisplayPage({ params }: { params: Promise<{id:string}> }) {
  await requirePagePermission("tournaments.view");
  const { id } = await params;
  let initial = null;
  try {
    initial = mergeHallUpdate(null,await readHallUpdate(id.toLowerCase(),true),id.toLowerCase());
  } catch {
    // The isolated board starts with an explicit unavailable state and retries
    // through the dedicated, authenticated hall feed.
  }
  return <HallDisplay initial={initial} tournamentId={id.toLowerCase()} serverNowIso={new Date().toISOString()} />;
}

