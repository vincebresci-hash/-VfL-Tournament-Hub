import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_HOME,
  ADMIN_LOGIN,
  canAccessAdmin,
  canAccessClub,
  CLUB_HOME,
  isAdminAccessReady,
} from "@/lib/auth/roles";
import {
  buildAdminLoginHref,
  buildLoginHref,
  isAdminPath,
  isClubPath,
} from "@/lib/auth/redirects";
import {
  copySessionCookies,
  updateSession,
} from "@/lib/supabase/update-session";

import {
  admissionHref, isAdmissionPath, isSpectatorLivePath, isSpectatorSnapshotPath,
  SPECTATOR_COOKIE, spectatorAdmissionConfig, spectatorLeaseAllows, spectatorNoStore,
} from "@/lib/live/spectator-admission";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Admission itself has no auth/session refresh or other upstream DB read.
  if (isAdmissionPath(path)) return NextResponse.next();
  const admissionEnabled = spectatorAdmissionConfig().limit !== null && isSpectatorLivePath(path);
  if (admissionEnabled && !spectatorLeaseAllows(request.cookies.get(SPECTATOR_COOKIE)?.value)) {
    if (isSpectatorSnapshotPath(path) || (request.method !== "GET" && request.method !== "HEAD")) {
      return NextResponse.json({error:"spectator_admission_required"},{status:429,
        headers:{...spectatorNoStore,"Retry-After":"60","X-VfL-Spectator-Admission":"required"}});
    }
    return NextResponse.redirect(new URL(admissionHref(path),request.url),{status:303,headers:spectatorNoStore});
  }
  // Capped public pages must not reuse a globally cached HTTP response or run
  // account-session refreshes for anonymous viewers. Page/route checks repeat
  // the signed-cookie check; the internal shared data cache is still usable.
  if (admissionEnabled) return NextResponse.next({headers:spectatorNoStore});
  // Deliberately skip cookie/session refresh for the anonymous JSON read only.
  if ((request.method === "GET" || request.method === "HEAD") &&
      /^\/live\/snapshot\/(?:overview|[0-9a-f-]{36})$/i.test(request.nextUrl.pathname)) {
    return NextResponse.next();
  }
  // Guest hall capability is checked in its own handlers; no admin auth refresh.
  if (/^\/hallenanzeige\/[0-9a-f-]{36}(?:\/(?:daten|session|zugang))?$/i.test(request.nextUrl.pathname)) {
    return NextResponse.next();
  }
  const { supabaseResponse, user, role } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  if (pathname === ADMIN_LOGIN) {
    if (user && canAccessAdmin(role) && isAdminAccessReady()) {
      return redirectWithSession(
        request,
        supabaseResponse,
        ADMIN_HOME,
      );
    }

    return supabaseResponse;
  }

  if (isAdminPath(pathname)) {
    if (!user) {
      return redirectWithSession(
        request,
        supabaseResponse,
        buildAdminLoginHref(pathname + search),
      );
    }

    if (!canAccessAdmin(role) || !isAdminAccessReady()) {
      return redirectWithSession(
        request,
        supabaseResponse,
        canAccessClub(role) ? CLUB_HOME : "/",
      );
    }

    return supabaseResponse;
  }

  if (isClubPath(pathname)) {
    if (!user) {
      return redirectWithSession(
        request,
        supabaseResponse,
        buildLoginHref(pathname + search),
      );
    }

    if (!canAccessClub(role)) {
      return redirectWithSession(
        request,
        supabaseResponse,
        canAccessAdmin(role) ? ADMIN_HOME : "/",
      );
    }

    return supabaseResponse;
  }

  return supabaseResponse;
}

function redirectWithSession(
  request: NextRequest,
  supabaseResponse: NextResponse,
  location: string,
) {
  const redirectResponse = NextResponse.redirect(new URL(location, request.url));
  return copySessionCookies(supabaseResponse, redirectResponse);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

