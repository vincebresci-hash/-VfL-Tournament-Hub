import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createServiceRoleClientIfConfigured } from "@/lib/supabase/service-role";
import {
  ADMISSION_PATH, SPECTATOR_COOKIE, LEASE_SECONDS, LEASE_GRACE_SECONDS,
  RENEW_WHEN_REMAINING_SECONDS, spectatorReturnPath, spectatorAdmissionConfig,
  spectatorNoStore, signSpectatorLease, verifySpectatorLease,
} from "@/lib/live/spectator-admission";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const originOk = (request: NextRequest) => request.headers.get("origin") === request.nextUrl.origin;
const admissionHeaders = {...spectatorNoStore, "Content-Type":"text/html; charset=utf-8",
  "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "Referrer-Policy":"no-referrer", "X-Robots-Tag":"noindex, nofollow"};
function waitingPage(next: string, message: string, status = 200) {
  // next is constrained to an ASCII allowlisted /live path.
  return new Response(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>VfL Live – Zuschauereinlass</title><style>body{background:#f4f6fa;color:#102448;font:16px system-ui;margin:0;padding:24px}main{max-width:460px;margin:12vh auto;background:white;padding:28px;border-top:6px solid #ffc928;border-radius:12px}h1{font-size:25px}p{line-height:1.55}button{background:#ffc928;color:#102448;border:0;border-radius:8px;font:inherit;font-weight:700;width:100%;padding:16px;cursor:pointer}</style><main><h1>VfL Tournament Hub – Live</h1><p>${message}</p><p>Die Turnierleitung, Helfer und Hallenanzeige haben Vorrang. Die Live-Ergebnisse werden etwa alle 90–120 Sekunden aktualisiert.</p><form method="post" action="${ADMISSION_PATH}"><input type="hidden" name="next" value="${next}"><button type="submit">Live-Ergebnisse öffnen</button></form></main></html>`,{status,headers:{...admissionHeaders,...(status>=400?{"Retry-After":"60"}:{})}});
}
function required() {
  return NextResponse.json({error:"spectator_admission_required"},{status:429,headers:{...spectatorNoStore,"Retry-After":"60","X-VfL-Spectator-Admission":"required"}});
}
const unavailable = () => NextResponse.json({error:"spectator_admission_unavailable"},{status:503,headers:{...spectatorNoStore,"Retry-After":"60"}});

export async function GET(request: NextRequest) {
  const {limit,secret} = spectatorAdmissionConfig();
  if (limit === null) return new Response(null,{status:404,headers:spectatorNoStore});
  const next = spectatorReturnPath(request.nextUrl.searchParams.get("next"));
  if (!limit || !secret) return waitingPage(next,"Zuschauereinlass vorübergehend nicht verfügbar.",503);
  if (verifySpectatorLease(request.cookies.get(SPECTATOR_COOKIE)?.value,secret))
    return NextResponse.redirect(new URL(next,request.url),{status:303,headers:spectatorNoStore});
  return waitingPage(next,`Es stehen maximal ${limit} aktive Zuschauer-Sitzungen zur Verfügung. Bitte öffne die Live-Ergebnisse, sobald ein Platz frei ist.`);
}

export async function POST(request: NextRequest) {
  const {limit,secret} = spectatorAdmissionConfig();
  if (limit === null) return new Response(null,{status:404,headers:spectatorNoStore});
  if (!originOk(request)) return new Response(null,{status:403,headers:spectatorNoStore});
  const renewal = request.headers.get("X-VfL-Spectator-Renew") === "1";
  if (!limit || !secret) return renewal ? unavailable() : waitingPage("/live","Zuschauereinlass vorübergehend nicht verfügbar.",503);
  let next = "/live";
  if (!renewal) {
    if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") ||
        Number(request.headers.get("content-length")||"0")>2048)
      return new Response(null,{status:400,headers:spectatorNoStore});
    const body = await request.text();
    if (body.length>2048) return new Response(null,{status:400,headers:spectatorNoStore});
    next = spectatorReturnPath(new URLSearchParams(body).get("next"));
  }
  const now = Math.floor(Date.now()/1000);
  const prior = verifySpectatorLease(request.cookies.get(SPECTATOR_COOKIE)?.value,secret,now,LEASE_GRACE_SECONDS);
  if (renewal && !prior) return required();
  // No DB request at all when an existing signed seat still has enough life.
  if (prior && prior.expiresAt - now > RENEW_WHEN_REMAINING_SECONDS)
    return renewal ? new NextResponse(null,{status:204,headers:spectatorNoStore})
      : NextResponse.redirect(new URL(next,request.url),{status:303,headers:spectatorNoStore});
  const fail = (status: 429|503, message: string) => renewal
    ? status === 429 ? required() : unavailable()
    : waitingPage(next,message,status);
  try {
    const admin = createServiceRoleClientIfConfigured();
    if (!admin) return fail(503,"Zuschauereinlass vorübergehend nicht verfügbar.");
    const id = prior?.id ?? randomUUID();
    const {data,error} = await admin.rpc("spectator_try_lease",{p_session_id:id,p_limit:limit}).abortSignal(AbortSignal.timeout(3500));
    if (error || !data || typeof data !== "object" || Array.isArray(data)) return fail(503,"Zuschauereinlass vorübergehend nicht verfügbar.");
    if (data.ok !== true) return data.reason === "full"
      ? fail(429,"Alle Plätze sind momentan belegt. Bitte versuche es in etwa einer Minute erneut.")
      : fail(503,"Zuschauereinlass ausgelastet. Bitte versuche es in etwa einer Minute erneut.");
    const expiresAt = data.expires_at_epoch;
    if (typeof expiresAt !== "number" || !Number.isSafeInteger(expiresAt) || expiresAt<=now || expiresAt>now+LEASE_SECONDS+60)
      return fail(503,"Zuschauereinlass vorübergehend nicht verfügbar.");
    const response = renewal ? new NextResponse(null,{status:204,headers:spectatorNoStore})
      : NextResponse.redirect(new URL(next,request.url),{status:303,headers:spectatorNoStore});
    response.cookies.set(SPECTATOR_COOKIE,signSpectatorLease({id,expiresAt},secret),
      {httpOnly:true,secure:request.nextUrl.protocol==="https:"||process.env.VERCEL_ENV==="production",sameSite:"lax",path:"/",maxAge:LEASE_SECONDS+LEASE_GRACE_SECONDS});
    return response;
  } catch {
    return fail(503,"Zuschauereinlass vorübergehend nicht verfügbar.");
  }
}
