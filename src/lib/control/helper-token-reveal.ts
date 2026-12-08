import "server-only";

import { cookies } from "next/headers";
import {
  HELPER_TOKEN_REVEAL_COOKIE,
  HELPER_TOKEN_REVEAL_MAX_ENTRIES,
  HELPER_TOKEN_REVEAL_MINUTES,
  helperRevealExpiresAt,
} from "@/lib/control/helper-token-reveal-constants";
import {
  openHelperTokenRevealPayload,
  pruneHelperTokenRevealEntries,
  sealHelperTokenRevealPayload,
  upsertHelperTokenRevealEntries,
  type HelperTokenRevealEntry,
  type RevealCookiePayload,
} from "@/lib/control/helper-token-reveal-crypto";

/**
 * Temporary admin-only redisplay of helper access URLs (QR / link).
 *
 * Plaintext never enters the database or browser storage. It is sealed with
 * AES-256-GCM into an HttpOnly cookie bound to the issuing admin userId.
 * Absolute reveal deadline = issue/renew time + 30 minutes (not extended by reload).
 * Helper access TTL (1–72h) remains independent. Multiple field tokens coexist
 * in the same sealed cookie (capped) and do not overwrite each other.
 */

export type { HelperTokenRevealEntry };

export type HelperTokenRevealSummary = {
  tokenId: string;
  tournamentId: string;
  fieldId: string;
  label: string;
  createdAt: string;
  revealExpiresAt: string;
  accessExpiresAt: string;
};

function revealKeyMaterial(): string | null {
  const material =
    process.env.HELPER_TOKEN_REVEAL_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    null;
  return material && material.length >= 16 ? material : null;
}

function cookieMaxAgeSeconds(entries: HelperTokenRevealEntry[], nowMs: number = Date.now()) {
  if (entries.length === 0) return 0;
  const latest = Math.max(...entries.map((entry) => Date.parse(entry.revealExpiresAt)));
  return Math.max(1, Math.ceil((latest - nowMs) / 1000));
}

async function writeSealedCookie(payload: RevealCookiePayload | null) {
  const store = await cookies();
  if (!payload || payload.entries.length === 0) {
    store.set(HELPER_TOKEN_REVEAL_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/admin",
      maxAge: 0,
    });
    return;
  }
  const material = revealKeyMaterial();
  if (!material) {
    store.set(HELPER_TOKEN_REVEAL_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/admin",
      maxAge: 0,
    });
    return;
  }
  const sealed = sealHelperTokenRevealPayload(payload, material);
  store.set(HELPER_TOKEN_REVEAL_COOKIE, sealed, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/admin",
    maxAge: cookieMaxAgeSeconds(payload.entries),
  });
}

async function readPayloadForUser(userId: string): Promise<RevealCookiePayload | null> {
  const material = revealKeyMaterial();
  if (!material) return null;
  const store = await cookies();
  const raw = store.get(HELPER_TOKEN_REVEAL_COOKIE)?.value;
  if (!raw) return null;
  const payload = openHelperTokenRevealPayload(raw, material);
  if (!payload || payload.userId !== userId) return null;
  const entries = pruneHelperTokenRevealEntries(payload.entries);
  if (entries.length !== payload.entries.length) {
    const next = { ...payload, entries };
    await writeSealedCookie(entries.length > 0 ? next : null);
    return entries.length > 0 ? next : null;
  }
  return { ...payload, entries };
}

export async function clearHelperTokenRevealCookie() {
  await writeSealedCookie(null);
}

export async function upsertHelperTokenReveal(input: {
  userId: string;
  tokenId: string;
  tournamentId: string;
  fieldId: string;
  label: string;
  plaintext: string;
  accessExpiresAt: string;
  /** Absolute reveal start; defaults to now. Reload must not extend this. */
  createdAt?: Date;
  /** When renewing/replacing, drop these prior token ids from the sealed store. */
  invalidateTokenIds?: string[];
}): Promise<{ revealExpiresAt: string } | { error: string }> {
  if (!revealKeyMaterial()) {
    return {
      error:
        "Temporäre QR-Anzeige ist auf dieser Umgebung nicht verfügbar (Reveal-Schlüssel fehlt).",
    };
  }

  const createdAt = input.createdAt ?? new Date();
  const revealExpiresAt = helperRevealExpiresAt(createdAt).toISOString();
  const existing = (await readPayloadForUser(input.userId))?.entries ?? [];
  const nextEntry: HelperTokenRevealEntry = {
    tokenId: input.tokenId,
    tournamentId: input.tournamentId,
    fieldId: input.fieldId,
    label: input.label,
    plaintext: input.plaintext,
    createdAt: createdAt.toISOString(),
    revealExpiresAt,
    accessExpiresAt: input.accessExpiresAt,
  };
  const entries = upsertHelperTokenRevealEntries(
    existing,
    nextEntry,
    input.invalidateTokenIds ?? [],
  );
  await writeSealedCookie({ v: 1, userId: input.userId, entries });
  return { revealExpiresAt };
}

export async function invalidateHelperTokenReveals(input: {
  userId: string;
  tokenIds?: string[];
  tournamentId?: string;
}) {
  const payload = await readPayloadForUser(input.userId);
  if (!payload) return;

  const dropIds = new Set(input.tokenIds ?? []);
  const dropWholeTournament =
    Boolean(input.tournamentId) && dropIds.size === 0;

  const entries = payload.entries.filter((entry) => {
    if (dropIds.has(entry.tokenId)) return false;
    if (dropWholeTournament && entry.tournamentId === input.tournamentId) {
      return false;
    }
    return true;
  });

  await writeSealedCookie(
    entries.length > 0 ? { v: 1, userId: input.userId, entries } : null,
  );
}

export async function listHelperTokenRevealSummaries(input: {
  userId: string;
  tournamentId: string;
}): Promise<HelperTokenRevealSummary[]> {
  const payload = await readPayloadForUser(input.userId);
  if (!payload) return [];
  return payload.entries
    .filter((entry) => entry.tournamentId === input.tournamentId)
    .map((entry) => ({
      tokenId: entry.tokenId,
      tournamentId: entry.tournamentId,
      fieldId: entry.fieldId,
      label: entry.label,
      createdAt: entry.createdAt,
      revealExpiresAt: entry.revealExpiresAt,
      accessExpiresAt: entry.accessExpiresAt,
    }));
}

export async function readHelperTokenRevealPlaintext(input: {
  userId: string;
  tournamentId: string;
  tokenId: string;
}): Promise<HelperTokenRevealEntry | null> {
  const payload = await readPayloadForUser(input.userId);
  if (!payload) return null;
  const entry = payload.entries.find(
    (item) =>
      item.tokenId === input.tokenId && item.tournamentId === input.tournamentId,
  );
  if (!entry) return null;
  if (Date.parse(entry.revealExpiresAt) <= Date.now()) return null;
  return entry;
}

export {
  HELPER_TOKEN_REVEAL_COOKIE,
  HELPER_TOKEN_REVEAL_MAX_ENTRIES,
  HELPER_TOKEN_REVEAL_MINUTES,
};
