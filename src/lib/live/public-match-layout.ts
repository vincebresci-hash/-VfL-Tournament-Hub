import type { MatchCardVariant } from "@/lib/live/match-center";

/**
 * Explicit public match-card body layouts.
 * Separates multi-live vertical stack from compact horizontal schedule/next/result rows
 * so one shared component cannot break the others.
 */
export type PublicMatchLayout =
  /** A — multi-field equal live (and single featured live hero). */
  | "stack-vertical"
  /** B — next / scheduled: home · VS · away. */
  | "row-vs"
  /** C/D — live on schedule or finished: home · score(/clock) · away. */
  | "row-score";

export function resolvePublicMatchLayout(input: {
  variant: MatchCardVariant;
  featured?: boolean;
  equalMultiLive?: boolean;
}): PublicMatchLayout {
  if (input.equalMultiLive) return "stack-vertical";
  if (input.variant === "next") return "row-vs";
  if (input.variant === "completed") return "row-score";
  // live
  if (input.featured) return "stack-vertical";
  return "row-score";
}
