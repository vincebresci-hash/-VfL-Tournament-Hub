import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { HallDisplay } from "@/components/admin/control/HallDisplay";
import { mergeHallUpdate, type HallSnapshot } from "@/lib/control/hall-feed";
import { HALL_ID, readGuestHallUpdate } from "@/lib/db/hall-display-queries";
import { HALL_GUEST_COOKIE, validateHallGuestAccess, allowHallGuestRead } from "@/lib/control/hall-guest-access";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Hallenanzeige",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function Page({params}:{params:Promise<{id:string}>}){
  const {id:raw}=await params;
  if(!HALL_ID.test(raw))notFound();
  const id=raw.toLowerCase();
  const access=validateHallGuestAccess(id,(await cookies()).get(HALL_GUEST_COOKIE)?.value);
  if(!access)return <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 px-6">
    <h1 className="font-display text-4xl font-bold">Hallenanzeige</h1>
    <p>Kein gültiger Zugang. Bitte den Hallenlink der Turnierleitung öffnen.</p>
  </main>;
  let initial:HallSnapshot|null=null;
  try {
    if(allowHallGuestRead(id,access.nonce)) initial=mergeHallUpdate(null,await readGuestHallUpdate(id,true),id);
  } catch { /* Retry through the isolated hall feed; no fabricated data. */ }
  return <HallDisplay initial={initial} tournamentId={id} serverNowIso={new Date().toISOString()} guest/>;
}
