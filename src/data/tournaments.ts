import type { AgeGroup } from "@/types/tournament";

/** Canonical age-group images in /public (optimized WebP from original photos). */
export const ageGroupImageSrc = {
  U7: "/u7.webp",
  U8: "/u8.webp",
  U9: "/u9.webp",
  U10: "/u10.webp",
  U11: "/u11.webp",
  U12: "/u12.webp",
  U13: "/u13.webp",
  U14: "/u14.webp",
  U15: "/u15.webp",
  // No dedicated standard photo exists yet for U16/U17, so their default falls
  // back to the closest existing youth image. This is only the age-group
  // default — any image (incl. the KSK graphics) can still be picked in the
  // admin form. Replace once real U16/U17 standard images are supplied.
  U16: "/u15.webp",
  U17: "/u15.webp",
  Firmenturnier: "/firmenturnier.webp",
} as const satisfies Record<AgeGroup, string>;

/** Card/hero crop focus — only U13 needs a top-weighted position (portrait source). */
export function tournamentImageObjectPosition(ageGroup: AgeGroup) {
  return ageGroup === "U13" ? "50% 20%" : "50% 50%";
}
