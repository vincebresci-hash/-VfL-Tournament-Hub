import type { AgeGroup } from "@/types/tournament";

/**
 * Categories for the tournament image picker. Add a new category here (and a
 * label below) to introduce another image series without touching AGE_GROUPS.
 */
export type TournamentImageCategory =
  | "standard"
  | "ksk"
  | "sommercup"
  | "nlz-cup"
  | "juniorinnen-sommercup"
  | "sponsor-cup";

export type TournamentImageOption = {
  /** Stable, unique identifier. Also used as the React key. */
  id: string;
  /** Human-readable name shown in the picker. */
  label: string;
  /** Public file path (served from /public). */
  src: string;
  /** Grouping for the categorized picker. */
  category: TournamentImageCategory;
  /** Optional age group this image is associated with. Purely informational. */
  ageGroup?: AgeGroup;
};

export const TOURNAMENT_IMAGE_CATEGORY_LABELS: Record<TournamentImageCategory, string> = {
  standard: "Standard-Turnierbilder",
  ksk: "Kreissparkassen Next Generation Cup",
  sommercup: "Sommercup 2027",
  "nlz-cup": "NLZ-Cup 2027",
  "juniorinnen-sommercup": "Juniorinnen Sommercup 2027",
  "sponsor-cup": "Sponsorenturniere",
};

/** Display order of the categories in the picker. */
export const TOURNAMENT_IMAGE_CATEGORY_ORDER: TournamentImageCategory[] = [
  "standard",
  "ksk",
  "sommercup",
  "nlz-cup",
  "juniorinnen-sommercup",
  "sponsor-cup",
];

/**
 * Central, extensible registry of selectable tournament images.
 *
 * This is the single source of truth for the "Vorhandenes Bild" picker. It is
 * intentionally NOT derived from AGE_GROUPS so that future tournament series or
 * sponsor images can be added here without overwriting existing files or being
 * tied to a specific age group. Every `id`, `label` and `src` must stay unique.
 *
 * The standard images below are the original tournament photos and must not be
 * replaced. The KSK (Kreissparkassen Next Generation Cup) graphics are an
 * additional set covering U7 through U17. The Sommercup 2027 graphics cover
 * U7–U15 as a third selectable series (U8/U9 labeled Sommerspieltag 2027).
 * NLZ-Cup 2027 starts with U13 and is extensible for future age classes.
 * Juniorinnen Sommercup 2027 starts with U11/U13 and is selectable independently
 * of the tournament age class. Existing tournament `image_url` values are never
 * rewritten by this registry.
 */
export const TOURNAMENT_IMAGES: TournamentImageOption[] = [
  { id: "std-u7", label: "U7 Bild", src: "/u7.webp", category: "standard", ageGroup: "U7" },
  { id: "std-u8", label: "U8 Bild", src: "/u8.webp", category: "standard", ageGroup: "U8" },
  { id: "std-u9", label: "U9 Bild", src: "/u9.webp", category: "standard", ageGroup: "U9" },
  { id: "std-u10", label: "U10 Bild", src: "/u10.webp", category: "standard", ageGroup: "U10" },
  { id: "std-u11", label: "U11 Bild", src: "/u11.webp", category: "standard", ageGroup: "U11" },
  { id: "std-u12", label: "U12 Bild", src: "/u12.webp", category: "standard", ageGroup: "U12" },
  { id: "std-u13", label: "U13 Bild", src: "/u13.webp", category: "standard", ageGroup: "U13" },
  { id: "std-u14", label: "U14 Bild", src: "/u14.webp", category: "standard", ageGroup: "U14" },
  { id: "std-u15", label: "U15 Bild", src: "/u15.webp", category: "standard", ageGroup: "U15" },
  {
    id: "std-firmenturnier",
    label: "Firmenturnier Bild",
    src: "/firmenturnier.webp",
    category: "standard",
    ageGroup: "Firmenturnier",
  },
  { id: "ksk-u7", label: "KSK U7", src: "/ksk-u7.webp", category: "ksk", ageGroup: "U7" },
  { id: "ksk-u8", label: "KSK U8", src: "/ksk-u8.webp", category: "ksk", ageGroup: "U8" },
  { id: "ksk-u9", label: "KSK U9", src: "/ksk-u9.webp", category: "ksk", ageGroup: "U9" },
  { id: "ksk-u10", label: "KSK U10", src: "/ksk-u10.webp", category: "ksk", ageGroup: "U10" },
  { id: "ksk-u11", label: "KSK U11", src: "/ksk-u11.webp", category: "ksk", ageGroup: "U11" },
  { id: "ksk-u12", label: "KSK U12", src: "/ksk-u12.webp", category: "ksk", ageGroup: "U12" },
  { id: "ksk-u13", label: "KSK U13", src: "/ksk-u13.webp", category: "ksk", ageGroup: "U13" },
  { id: "ksk-u14", label: "KSK U14", src: "/ksk-u14.webp", category: "ksk", ageGroup: "U14" },
  { id: "ksk-u15", label: "KSK U15", src: "/ksk-u15.webp", category: "ksk", ageGroup: "U15" },
  { id: "ksk-u16", label: "KSK U16", src: "/ksk-u16.webp", category: "ksk", ageGroup: "U16" },
  { id: "ksk-u17", label: "KSK U17", src: "/ksk-u17.webp", category: "ksk", ageGroup: "U17" },
  {
    id: "sommercup-u7",
    label: "Sommercup U7",
    src: "/sommercup-u7.webp",
    category: "sommercup",
    ageGroup: "U7",
  },
  {
    id: "sommercup-u8",
    label: "Sommerspieltag 2027 U8",
    src: "/sommercup-u8.webp",
    category: "sommercup",
    ageGroup: "U8",
  },
  {
    id: "sommercup-u9",
    label: "Sommerspieltag 2027 U9",
    src: "/sommercup-u9.webp",
    category: "sommercup",
    ageGroup: "U9",
  },
  {
    id: "sommercup-u10",
    label: "Sommercup U10",
    src: "/sommercup-u10.webp",
    category: "sommercup",
    ageGroup: "U10",
  },
  {
    id: "sommercup-u11",
    label: "Sommercup U11",
    src: "/sommercup-u11.webp",
    category: "sommercup",
    ageGroup: "U11",
  },
  {
    id: "sommercup-u12",
    label: "Sommercup U12",
    src: "/sommercup-u12.webp",
    category: "sommercup",
    ageGroup: "U12",
  },
  {
    id: "sommercup-u13",
    label: "Sommercup U13",
    src: "/sommercup-u13.webp",
    category: "sommercup",
    ageGroup: "U13",
  },
  {
    id: "sommercup-u14",
    label: "Sommercup U14",
    src: "/sommercup-u14.webp",
    category: "sommercup",
    ageGroup: "U14",
  },
  {
    id: "sommercup-u15",
    label: "Sommercup U15",
    src: "/sommercup-u15.webp",
    category: "sommercup",
    ageGroup: "U15",
  },
  {
    id: "nlz-cup-u13",
    label: "U13 Quali-Turnier zum NLZ-Cup 2027",
    src: "/nlz-cup-u13.webp",
    category: "nlz-cup",
    ageGroup: "U13",
  },
  {
    id: "juniorinnen-sommercup-u11",
    label: "U11 Juniorinnen – Sommercup 2027",
    src: "/juniorinnen-sommercup-u11.webp",
    category: "juniorinnen-sommercup",
    ageGroup: "U11",
  },
  {
    id: "juniorinnen-sommercup-u13",
    label: "U13 Juniorinnen – Sommercup 2027",
    src: "/juniorinnen-sommercup-u13.webp",
    category: "juniorinnen-sommercup",
    ageGroup: "U13",
  },
  {
    id: "sponsor-kuechen-schuler-u7",
    label: "U7 Küchen Schuler Cup",
    src: "/kuechen-schuler-cup-u7.webp",
    category: "sponsor-cup",
    ageGroup: "U7",
  },
  {
    id: "sponsor-elektro-service-schulz-u8",
    label: "U8 Elektro-Service Schulz Cup",
    src: "/elektro-service-schulz-cup-u8.webp",
    category: "sponsor-cup",
    ageGroup: "U8",
  },
  {
    id: "sponsor-attinger-u9",
    label: "U9 Attinger Cup",
    src: "/attinger-cup-u9.webp",
    category: "sponsor-cup",
    ageGroup: "U9",
  },
];

/**
 * Slug → sponsor artwork. Display-only override so public/admin surfaces show
 * the correct cup image without rewriting productive `image_url` rows.
 * Never keyed by age class alone.
 */
export const SPONSOR_CUP_IMAGE_BY_SLUG: Readonly<Record<string, string>> = {
  "u7-kuechen-schuler-cup-vormittags": "/kuechen-schuler-cup-u7.webp",
  "u7-kuechen-schuler-cup-nachmittags": "/kuechen-schuler-cup-u7.webp",
  "u8-elektro-service-schulz-cup-vormittags": "/elektro-service-schulz-cup-u8.webp",
  "u8-elektro-service-schulz-cup-nachmittags": "/elektro-service-schulz-cup-u8.webp",
  "u9-attinger-cup-vormittags": "/attinger-cup-u9.webp",
  "u9-attinger-cup-nachmittags": "/attinger-cup-u9.webp",
};

export function resolveSponsorCupImageBySlug(slug: string | null | undefined): string | null {
  if (!slug) return null;
  return SPONSOR_CUP_IMAGE_BY_SLUG[slug.trim().toLowerCase()] ?? null;
}

/** All known image paths, used to detect whether a value is a preset or a custom URL. */
export const TOURNAMENT_IMAGE_SRCS: readonly string[] = TOURNAMENT_IMAGES.map((image) => image.src);

export function isKnownTournamentImageSrc(src: string): boolean {
  return TOURNAMENT_IMAGE_SRCS.includes(src);
}

export function isKskTournamentImageSrc(src: string | null | undefined): boolean {
  if (!src) return false;
  const normalized = src.trim().toLowerCase();
  // Square originals and card landscape variants share the /ksk- prefix.
  return normalized.startsWith("/ksk-");
}

export function isSommercupTournamentImageSrc(src: string | null | undefined): boolean {
  if (!src) return false;
  return src.trim().toLowerCase().startsWith("/sommercup-");
}

export function isNlzCupTournamentImageSrc(src: string | null | undefined): boolean {
  if (!src) return false;
  return src.trim().toLowerCase().startsWith("/nlz-cup-");
}

export function isJuniorinnenSommercupTournamentImageSrc(
  src: string | null | undefined,
): boolean {
  if (!src) return false;
  return src.trim().toLowerCase().startsWith("/juniorinnen-sommercup-");
}

export function isSponsorCupTournamentImageSrc(src: string | null | undefined): boolean {
  if (!src) return false;
  const normalized = src.trim().toLowerCase();
  return (
    normalized === "/kuechen-schuler-cup-u7.webp" ||
    normalized === "/elektro-service-schulz-cup-u8.webp" ||
    normalized === "/attinger-cup-u9.webp" ||
    normalized.startsWith("/kuechen-schuler-") ||
    normalized.startsWith("/elektro-service-schulz-") ||
    normalized.startsWith("/attinger-cup-")
  );
}

/**
 * Branded series artwork (KSK / Sommercup / NLZ-Cup / Juniorinnen / Sponsor)
 * already includes crest/logo treatment. Public cards and heroes skip the
 * extra VfL crest overlay for these paths.
 */
export function isBrandedSeriesTournamentImageSrc(src: string | null | undefined): boolean {
  return (
    isKskTournamentImageSrc(src) ||
    isSommercupTournamentImageSrc(src) ||
    isNlzCupTournamentImageSrc(src) ||
    isJuniorinnenSommercupTournamentImageSrc(src) ||
    isSponsorCupTournamentImageSrc(src)
  );
}

/**
 * Public 4:3 landscape variants keyed by the productive square KSK identity.
 *
 * Productive DB / picker values stay on `/ksk-uN.webp` (square). All public
 * surfaces — start page, tournament cards, and tournament detail heroes —
 * resolve to `/ksk-uN-card.webp` without rewriting stored paths. Admin picker
 * thumbnails keep the square originals.
 *
 * Sommercup, NLZ-Cup and Juniorinnen Sommercup assets are already 4:3
 * landscapes stored as `/sommercup-uN.webp` / `/nlz-cup-uN.webp` /
 * `/juniorinnen-sommercup-uN.webp` and need no remap.
 *
 * U17 artwork intentionally carries a "U16/U17" caption; the slot remains U17.
 */
export const KSK_CARD_IMAGE_BY_SQUARE_SRC: Readonly<Record<string, string>> = {
  "/ksk-u7.webp": "/ksk-u7-card.webp",
  "/ksk-u8.webp": "/ksk-u8-card.webp",
  "/ksk-u9.webp": "/ksk-u9-card.webp",
  "/ksk-u10.webp": "/ksk-u10-card.webp",
  "/ksk-u11.webp": "/ksk-u11-card.webp",
  "/ksk-u12.webp": "/ksk-u12-card.webp",
  "/ksk-u13.webp": "/ksk-u13-card.webp",
  "/ksk-u14.webp": "/ksk-u14-card.webp",
  "/ksk-u15.webp": "/ksk-u15-card.webp",
  "/ksk-u16.webp": "/ksk-u16-card.webp",
  "/ksk-u17.webp": "/ksk-u17-card.webp",
};

/** Resolve the public media path (cards, start page, detail hero) from a stored tournament image. */
export function resolveTournamentCardImageSrc(src: string | null | undefined): string | undefined {
  if (!src) return undefined;
  const normalized = src.trim();
  return KSK_CARD_IMAGE_BY_SQUARE_SRC[normalized.toLowerCase()] ?? normalized;
}

const KSK_CARD_LANDSCAPE_SRCS = new Set(Object.values(KSK_CARD_IMAGE_BY_SQUARE_SRC));

/** True when `src` is one of the dedicated 4:3 KSK card landscape assets. */
export function isKskCardLandscapeImageSrc(src: string | null | undefined): boolean {
  if (!src) return false;
  return KSK_CARD_LANDSCAPE_SRCS.has(src.trim().toLowerCase());
}

export type TournamentImageGroup = {
  category: TournamentImageCategory;
  label: string;
  images: TournamentImageOption[];
};

/** Registry grouped by category in display order; empty categories are dropped. */
export function tournamentImagesByCategory(): TournamentImageGroup[] {
  return TOURNAMENT_IMAGE_CATEGORY_ORDER.map((category) => ({
    category,
    label: TOURNAMENT_IMAGE_CATEGORY_LABELS[category],
    images: TOURNAMENT_IMAGES.filter((image) => image.category === category),
  })).filter((group) => group.images.length > 0);
}

export function resolveImageAfterAgeGroupChange(input: {
  currentImage: string;
  nextAgeGroup: AgeGroup;
  imageSelectionTouched: boolean;
}): string {
  if (input.imageSelectionTouched) {
    return input.currentImage;
  }

  return ageGroupDefaultImage(input.nextAgeGroup);
}

function ageGroupDefaultImage(ageGroup: AgeGroup): string {
  const image = TOURNAMENT_IMAGES.find(
    (option) => option.category === "standard" && option.ageGroup === ageGroup,
  );

  // U16/U17 intentionally share the neutral U15 standard photo until original
  // age-specific standard assets are supplied. The admin form imports the
  // authoritative fallback map, so keep this registry helper focused on picker
  // entries and return the neutral path for those two age groups.
  if (!image && (ageGroup === "U16" || ageGroup === "U17")) {
    return "/u15.webp";
  }

  return image?.src ?? "/u10.webp";
}

/** Infer image-series category from a stored image path or tournament name. */
export function inferTournamentImageSeries(input: {
  imageUrl?: string | null;
  name?: string | null;
  slug?: string | null;
}): TournamentImageCategory {
  const image = input.imageUrl?.trim().toLowerCase() ?? "";
  if (isSponsorCupTournamentImageSrc(image) || resolveSponsorCupImageBySlug(input.slug)) {
    return "sponsor-cup";
  }
  if (image.startsWith("/juniorinnen-sommercup-")) return "juniorinnen-sommercup";
  if (image.startsWith("/nlz-cup-")) return "nlz-cup";
  if (image.startsWith("/sommercup-")) return "sommercup";
  if (image.startsWith("/ksk-")) return "ksk";

  const name = input.name?.toLowerCase() ?? "";
  if (name.includes("juniorinnen")) return "juniorinnen-sommercup";
  if (name.includes("nlz-cup") || name.includes("nlz cup") || /\bnlz\b/.test(name)) {
    return "nlz-cup";
  }
  if (name.includes("sommercup") || name.includes("sommerspieltag")) return "sommercup";
  if (
    name.includes("kreissparkasse") ||
    name.includes("next generation") ||
    /\bksk\b/.test(name)
  ) {
    return "ksk";
  }
  if (
    name.includes("küchen schuler") ||
    name.includes("kuechen schuler") ||
    name.includes("elektro-service schulz") ||
    name.includes("attinger cup")
  ) {
    return "sponsor-cup";
  }

  return "standard";
}
