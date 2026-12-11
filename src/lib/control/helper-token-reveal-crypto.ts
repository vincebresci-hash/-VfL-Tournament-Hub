/**
 * Pure AES-GCM helpers for temporary admin helper-token reveal cookies.
 * No Next.js cookies API — safe for Node unit tests.
 */

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import {
  HELPER_TOKEN_REVEAL_MAX_ENTRIES,
} from "@/lib/control/helper-token-reveal-constants";

export type HelperTokenRevealEntry = {
  tokenId: string;
  tournamentId: string;
  fieldId: string;
  label: string;
  plaintext: string;
  createdAt: string;
  revealExpiresAt: string;
  accessExpiresAt: string;
};

export type RevealCookiePayload = {
  v: 1;
  userId: string;
  entries: HelperTokenRevealEntry[];
};

/** Soft browser cookie budget used for size assertions (typical practical limit). */
export const HELPER_TOKEN_REVEAL_COOKIE_SOFT_LIMIT_BYTES = 3500;

export function deriveHelperTokenRevealAesKey(material: string): Buffer {
  return createHash("sha256")
    .update(`vfl-helper-token-reveal-v1:${material}`, "utf8")
    .digest();
}

export function sealHelperTokenRevealPayload(
  payload: RevealCookiePayload,
  keyMaterial: string,
): string {
  const key = deriveHelperTokenRevealAesKey(keyMaterial);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function openHelperTokenRevealPayload(
  sealed: string,
  keyMaterial: string,
): RevealCookiePayload | null {
  try {
    const key = deriveHelperTokenRevealAesKey(keyMaterial);
    const raw = Buffer.from(sealed, "base64url");
    if (raw.length < 12 + 16 + 1) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const encrypted = raw.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const json = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");
    const parsed = JSON.parse(json) as RevealCookiePayload;
    if (parsed?.v !== 1 || typeof parsed.userId !== "string" || !Array.isArray(parsed.entries)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function pruneHelperTokenRevealEntries(
  entries: HelperTokenRevealEntry[],
  nowMs: number = Date.now(),
  maxEntries: number = HELPER_TOKEN_REVEAL_MAX_ENTRIES,
): HelperTokenRevealEntry[] {
  return entries
    .filter((entry) => Date.parse(entry.revealExpiresAt) > nowMs)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, maxEntries);
}

/** Merge a new/updated entry without dropping unrelated active reveals. */
export function upsertHelperTokenRevealEntries(
  existing: HelperTokenRevealEntry[],
  nextEntry: HelperTokenRevealEntry,
  invalidateTokenIds: string[] = [],
  nowMs: number = Date.now(),
): HelperTokenRevealEntry[] {
  const invalidate = new Set(invalidateTokenIds);
  invalidate.add(nextEntry.tokenId);
  const kept = existing.filter((entry) => !invalidate.has(entry.tokenId));
  return pruneHelperTokenRevealEntries([nextEntry, ...kept], nowMs);
}

export function estimateSealedRevealCookieBytes(
  payload: RevealCookiePayload,
  keyMaterial: string,
): number {
  return Buffer.byteLength(sealHelperTokenRevealPayload(payload, keyMaterial), "utf8");
}
