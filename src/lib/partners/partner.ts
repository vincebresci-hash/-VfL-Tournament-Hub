import type { PartnerRow } from "@/lib/supabase/database";
import type { Partner, PartnerInput, PublicPartner } from "@/types/partner";

export function toPartner(row: PartnerRow): Partner {
  return {
    id: row.id,
    name: row.name,
    logoUrl: row.logo_url,
    websiteUrl: row.website_url,
    description: row.description ?? null,
    isActive: row.is_active,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicPartner(row: PartnerRow): PublicPartner {
  return {
    id: row.id,
    name: row.name,
    // Display remap only — never writes partners.logo_url.
    logoUrl: resolvePartnerLogoDisplayUrl(row.logo_url),
    websiteUrl: row.website_url,
    description: row.description ?? null,
    sortOrder: row.sort_order,
  };
}

/**
 * Stable public display URLs for known-broken / flaky external logo hosts.
 * Does not mutate the database; admin still sees the stored URL via `toPartner`.
 *
 * - JAKO: `new-gen.shop` is Cloudflare-challenged (HTTP 403 for many clients /
 *   PDF/server fetch). Official brand asset on cdn.jako.com stays reachable.
 * - Kreissparkasse: postimg host loads slowly / empty until decode; same-origin
 *   mirror of the identical red-on-white original keeps cards and PDF reliable.
 */
export const PARTNER_LOGO_DISPLAY_REMAP: ReadonlyArray<{
  match: RegExp;
  displayUrl: string;
  reason: string;
}> = [
  {
    match: /^https?:\/\/(?:www\.)?new-gen\.shop\/.*\/jako\.png(?:\?.*)?$/i,
    displayUrl: "https://cdn.jako.com/userdata/images/Basics/logo-blue.svg",
    reason: "JAKO Cloudflare 403 on new-gen.shop → official cdn.jako.com",
  },
  {
    match:
      /^https?:\/\/i\.postimg\.cc\/7Ly0k210\/kreissparkasse-LOGO-1024x384\.jpg(?:\?.*)?$/i,
    displayUrl: "/partners/kreissparkasse-esslingen-nuertingen.jpg",
    reason: "KSK postimg reliability → same-origin original mirror",
  },
];

export function resolvePartnerLogoDisplayUrl(
  logoUrl: string | null | undefined,
): string | null {
  const trimmed = logoUrl?.trim() || null;
  if (!trimmed) return null;
  for (const entry of PARTNER_LOGO_DISPLAY_REMAP) {
    if (entry.match.test(trimmed)) {
      return entry.displayUrl;
    }
  }
  return trimmed;
}

/** Soft plate behind partner logos on white cards (component-scoped, not global CSS). */
export function partnerLogoWellClassName(options?: {
  /** Slightly stronger plate for known light-on-light risk partners. */
  contrast?: "default" | "soft";
}) {
  const contrast = options?.contrast ?? "default";
  return contrast === "soft"
    ? "rounded-md border border-line/70 bg-[#eef2f6]"
    : "rounded-md border border-line/60 bg-[#f5f7fa]";
}

export function partnerNeedsSoftLogoPlate(
  partner: Pick<PublicPartner, "name" | "logoUrl">,
) {
  return /kreissparkasse|sparkasse/i.test(partner.name);
}

export function cleanOptionalText(value: string | null | undefined) {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Optional website: empty allowed.
 * Accepts bare domains (adds https://) or http(s) URLs.
 * Rejects javascript:/data:/file: and other non-http(s) schemes.
 */
export function normalizePartnerWebsiteUrl(
  value: string | null | undefined,
): { ok: true; url: string | null } | { ok: false; error: string } {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) {
    return { ok: true, url: null };
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("file:") ||
    lower.startsWith("vbscript:")
  ) {
    return { ok: false, error: "Ungültige Website-URL." };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const url = new URL(withProtocol);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { ok: false, error: "Website muss mit http:// oder https:// beginnen." };
    }
    if (!url.hostname.includes(".")) {
      return { ok: false, error: "Bitte eine gültige Website angeben." };
    }
    return { ok: true, url: url.toString() };
  } catch {
    return { ok: false, error: "Bitte eine gültige Website angeben." };
  }
}

/**
 * Absolute logo URL only (http/https). Empty is invalid for URL-save mode
 * (removal uses explicit remove). Never fetches the URL.
 */
export function normalizePartnerLogoUrl(
  value: string | null | undefined,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) {
    return {
      ok: false,
      error: "Bitte eine Logo-URL angeben.",
    };
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("file:") ||
    lower.startsWith("vbscript:")
  ) {
    return { ok: false, error: "Ungültige Logo-URL." };
  }

  if (trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("../")) {
    return {
      ok: false,
      error: "Logo-URL muss absolut mit http:// oder https:// beginnen.",
    };
  }

  if (!/^https?:\/\//i.test(trimmed)) {
    return {
      ok: false,
      error: "Logo-URL muss mit http:// oder https:// beginnen.",
    };
  }

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return {
        ok: false,
        error: "Logo-URL muss mit http:// oder https:// beginnen.",
      };
    }
    if (!url.hostname.includes(".")) {
      return { ok: false, error: "Bitte eine gültige Logo-URL angeben." };
    }
    return { ok: true, url: url.toString() };
  } catch {
    return { ok: false, error: "Bitte eine gültige Logo-URL angeben." };
  }
}

export function validatePartnerInput(
  input: PartnerInput,
): { error: string | null; value: null } | {
  error: null;
  value: {
      name: string;
      website_url: string | null;
      description: string | null;
    is_active: boolean;
    sort_order: number;
  };
} {
  const name = input.name?.trim() ?? "";
  if (!name) {
    return { error: "Bitte einen Partnernamen angeben.", value: null };
  }

  const website = normalizePartnerWebsiteUrl(input.websiteUrl);
  if (!website.ok) {
    return { error: website.error, value: null };
  }

  const sortOrderRaw = Number(input.sortOrder);
  const sortOrder = Number.isFinite(sortOrderRaw)
    ? Math.trunc(sortOrderRaw)
    : 0;

  return {
    error: null,
    value: {
      name,
      website_url: website.url,
      description: cleanOptionalText(input.description),
      is_active: Boolean(input.isActive),
      sort_order: sortOrder,
    },
  };
}

export function comparePartnersForPublicOrder(
  a: Pick<PublicPartner, "sortOrder" | "name" | "id">,
  b: Pick<PublicPartner, "sortOrder" | "name" | "id">,
) {
  if (a.sortOrder !== b.sortOrder) {
    return a.sortOrder - b.sortOrder;
  }
  const byName = a.name.localeCompare(b.name, "de");
  if (byName !== 0) {
    return byName;
  }
  return a.id.localeCompare(b.id);
}
