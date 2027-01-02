import { cookies } from "next/headers";
import { HALL_ID, readGuestHallUpdate } from "@/lib/db/hall-display-queries";
import { HALL_GUEST_COOKIE, validateHallGuestAccess, allowHallGuestRead } from "@/lib/control/hall-guest-access";

export const dynamic = "force-dynamic";
export const revalidate = 0;
const json = (body:unknown,status=200,extra:Record<string,string>={}) => Response.json(body,{status,headers:{
  "Cache-Control":"private, no-store, max-age=0","Vary":"Cookie","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer",...extra
}});
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id:raw} = await params;
  if (!HALL_ID.test(raw)) return json({error:"invalid_access"},401);
  const id = raw.toLowerCase();
  const access = validateHallGuestAccess(id,(await cookies()).get(HALL_GUEST_COOKIE)?.value);
  if (!access) return json({error:"invalid_access"},401);
  if (!allowHallGuestRead(id,access.nonce)) return json({error:"rate_limited"},429,{"Retry-After":"5"});
  try {
    const snapshot = await readGuestHallUpdate(id,new URL(request.url).searchParams.get("voll")==="1");
    return snapshot ? json(snapshot) : json({error:"not_found"},404);
  } catch (error) {
    // Deliberately do not log error contents, request URL, cookies or access tokens.
    const cause = error instanceof Error && error.message === "Hall metadata unavailable" ? "metadata" :
      error instanceof Error && error.message === "Hall feed unavailable" ? "scores" : "other";
    console.warn("[hall-feed] temporarily_unavailable", {surface:"guest", cause});
    return json({error:"temporarily_unavailable"},503,{"Retry-After":"5"});
  }
}
