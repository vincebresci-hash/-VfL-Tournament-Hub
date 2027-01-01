import "server-only";
import { issueHallGuestToken, verifyHallGuestToken } from "./hall-guest-token";

export const HALL_GUEST_COOKIE = "vfl_hall_read";
export const hallGuestPath = (id: string) => "/hallenanzeige/" + id.toLowerCase();
function keyMaterial() {
  const secret = process.env.HALL_DISPLAY_LINK_SECRET?.trim() ||
    process.env.HELPER_TOKEN_REVEAL_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  // Purpose-separated signature, and no cross-environment replay.
  return secret.length >= 16 ? secret + ":" + (process.env.VERCEL_ENV ?? "local") : "";
}
export function createHallGuestAccess(id: string) {
  return issueHallGuestToken(keyMaterial(), id);
}
export function validateHallGuestAccess(id: string, value: unknown) {
  return verifyHallGuestToken(keyMaterial(), id, value);
}

// Best-effort per-instance burst protection of valid private links only.
// Authentication is checked before any DB access. Never retain raw tokens.
const windows = new Map<string,{until:number;count:number}>();
export function allowHallGuestRead(id: string, nonce: string, now = Date.now()) {
  const key = id.toLowerCase()+":"+nonce;
  const current = windows.get(key);
  if (current && current.until > now) {
    if (current.count >= 60) return false;
    current.count++;
    return true;
  }
  if (windows.size >= 256) {
    for (const [k,v] of windows) if (v.until <= now) windows.delete(k);
    if (windows.size >= 256) return false;
  }
  windows.set(key,{until:now+60_000,count:1});
  return true;
}
