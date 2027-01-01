import { NextResponse } from "next/server";
import { HALL_GUEST_ID } from "@/lib/control/hall-guest-token";
import { HALL_GUEST_COOKIE, hallGuestPath, validateHallGuestAccess } from "@/lib/control/hall-guest-access";

export const dynamic = "force-dynamic";
const json = (body:unknown,status=200) => NextResponse.json(body,{status,headers:{
  "Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"
}});
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id:raw}=await params;
  if (!HALL_GUEST_ID.test(raw) || request.headers.get("origin") !== new URL(request.url).origin ||
      !request.headers.get("content-type")?.startsWith("text/plain")) return json({error:"invalid_access"},403);
  if (Number(request.headers.get("content-length") ?? 0)>128) return json({error:"invalid_access"},400);
  const id=raw.toLowerCase();
  const token=await request.text();
  const access=validateHallGuestAccess(id,token);
  if (!access) return json({error:"invalid_access"},401);
  const response=json({ok:true});
  response.cookies.set(HALL_GUEST_COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",
    sameSite:"strict",path:hallGuestPath(id),expires:new Date(access.expires*1000)});
  return response;
}
