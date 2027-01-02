import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { admissionHref, SPECTATOR_COOKIE, spectatorAdmissionConfig, spectatorLeaseAllows } from "@/lib/live/spectator-admission";

export async function spectatorPageAllowed() {
  if (spectatorAdmissionConfig().limit === null) return true;
  return spectatorLeaseAllows((await cookies()).get(SPECTATOR_COOKIE)?.value);
}
// Defense in depth: no expensive snapshot if the request bypasses Proxy.
export async function requireSpectatorPageLease(path: string) {
  if (!(await spectatorPageAllowed())) redirect(admissionHref(path));
}
