import { requirePermission } from "@/lib/auth/guards";
import { readHallUpdate, HALL_ID } from "@/lib/db/hall-display-queries";

export const dynamic = "force-dynamic";
export const revalidate = 0;
const headers = { "Cache-Control":"private, no-store, max-age=0", "Vary":"Cookie", "X-Robots-Tag":"noindex, nofollow" };
const json = (body: unknown,status=200,extra: Record<string,string>={}) => Response.json(body,{status,headers:{...headers,...extra}});

export async function GET(request: Request,{params}:{params:Promise<{id:string}>}) {
  try {
    const access = await requirePermission("tournaments.view");
    if ("error" in access) return json({error:"invalid_access"},access.session ? 403 : 401);
    const {id} = await params;
    if (!HALL_ID.test(id)) return json({error:"not_found"},404);
    const snapshot = await readHallUpdate(id.toLowerCase(),new URL(request.url).searchParams.get("voll")==="1");
    return snapshot ? json(snapshot) : json({error:"not_found"},404);
  } catch (error) {
    // Deliberately do not log error contents, request URL, cookies or access tokens.
    const cause = error instanceof Error && error.message === "Hall metadata unavailable" ? "metadata" :
      error instanceof Error && error.message === "Hall feed unavailable" ? "scores" : "other";
    console.warn("[hall-feed] temporarily_unavailable", {surface:"admin", cause});
    return json({error:"temporarily_unavailable"},503,{"Retry-After":"5"});
  }
}
