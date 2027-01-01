import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requirePagePermission } from "@/lib/rbac/page-access";
import { HALL_GUEST_ID } from "@/lib/control/hall-guest-token";
import { createHallGuestAccess,hallGuestPath } from "@/lib/control/hall-guest-access";
import { HallGuestShare } from "@/components/admin/control/HallGuestShare";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Hallenlink",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function Page({params}:{params:Promise<{id:string}>}){
  await requirePagePermission("tournaments.view");
  const {id:raw}=await params;
  if(!HALL_GUEST_ID.test(raw))notFound();
  const id=raw.toLowerCase();
  const client=await createClient();
  const {data,error}=await client.from("tournaments").select("id,name,live_published_at").eq("id",id).is("archived_at",null).maybeSingle();
  if(error||!data)notFound();
  const issued=data.live_published_at ? createHallGuestAccess(id) : null;
  return <main className="mx-auto grid w-full max-w-xl gap-5 p-6">
    <h1 className="font-display text-3xl font-bold">Hallenlink</h1>
    <p className="font-semibold">{data.name}</p>
    {issued ? <>
      <p>Nur für die Hallenanzeige. Kein Konto, keine Spielstandsänderungen. Bitte nur an die zuständige Person weitergeben.</p>
      <p>Gültig bis {new Date(issued.expires*1000).toLocaleString("de-DE",{timeZone:"Europe/Berlin"})} Uhr.</p>
      <HallGuestShare relativePath={hallGuestPath(id)+"/zugang#"+issued.token}/>
    </> : <p>{data.live_published_at ? "Hallenlink derzeit nicht verfügbar." : "Bitte zuerst die Live-Ansicht des Turniers freigeben."}</p>}
    <a href={"/admin/turniere/"+id+"/steuerung"} className="underline">Zurück zur Turniersteuerung</a>
  </main>;
}
