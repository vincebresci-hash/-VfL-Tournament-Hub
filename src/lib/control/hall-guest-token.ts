import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const HALL_GUEST_TTL_SECONDS = 48 * 60 * 60;
export const HALL_GUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sign(secret: string, id: string, payload: string) {
  // Domain separation: a hall capability cannot authorize Supabase or helpers.
  const key = createHmac("sha256", secret).update("vfl-hall-read-only-key-v1").digest();
  return createHmac("sha256", key).update(id.toLowerCase() + ":" + payload).digest("base64url");
}

export function issueHallGuestToken(secret: string, id: string, now = Date.now()) {
  if (secret.length < 16 || !HALL_GUEST_ID.test(id)) return null;
  const expires = Math.floor(now / 1000) + HALL_GUEST_TTL_SECONDS;
  const payload = "v1." + expires + "." + randomBytes(16).toString("base64url");
  return { token: payload + "." + sign(secret, id, payload), expires };
}

export function verifyHallGuestToken(secret: string, id: string, token: unknown, now = Date.now()) {
  if (secret.length < 16 || !HALL_GUEST_ID.test(id) || typeof token !== "string" ||
      !/^v1\.\d{10}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [version, expiry, nonce, signature] = token.split(".");
  const expires = Number(expiry);
  const seconds = Math.floor(now / 1000);
  if (expires <= seconds || expires > seconds + HALL_GUEST_TTL_SECONDS) return null;
  const expected = sign(secret, id, [version, expiry, nonce].join("."));
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  return { expires, nonce };
}
