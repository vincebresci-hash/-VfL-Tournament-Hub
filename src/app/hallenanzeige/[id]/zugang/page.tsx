import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HallGuestExchange } from "@/components/admin/control/HallGuestExchange";
import { HALL_GUEST_ID } from "@/lib/control/hall-guest-token";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Hallenanzeige-Zugang",robots:{index:false,follow:false},referrer:"no-referrer"};
export default async function Page({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!HALL_GUEST_ID.test(id))notFound();
  return <HallGuestExchange tournamentId={id.toLowerCase()}/>;
}
