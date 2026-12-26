/**
 * Release 7.1.2 — Mehr overflow menu helpers (pure, no React).
 */

import {
  TOURNAMENT_QUICK_ACTION_DEFS,
  isQuickActionAllowed,
  type TournamentQuickActionCapabilities,
  type TournamentQuickActionDef,
} from "@/lib/admin/tournament-quick-actions";

export const MEHR_MENU_WIDTH_PX = 240;
export const MEHR_MENU_VIEWPORT_PAD_PX = 8;
export const MEHR_MENU_MAX_HEIGHT_PX = 320;

/** Non-primary actions that belong in the Mehr overflow menu. */
export function resolveMehrMenuDefs(
  capabilities: TournamentQuickActionCapabilities,
): TournamentQuickActionDef[] {
  return TOURNAMENT_QUICK_ACTION_DEFS.filter(
    (def) => isQuickActionAllowed(def, capabilities) && !def.primary,
  );
}

/**
 * Only primaryWide items hide from Mehr at xl+ (shown inline there).
 * Overflow-only actions must never receive xl:hidden.
 */
export function mehrMenuItemVisibilityClass(
  def: TournamentQuickActionDef,
): string | undefined {
  return def.primaryWide ? "xl:hidden" : undefined;
}

export function computeMehrMenuPosition(
  anchor: {
    top: number;
    bottom: number;
    right: number;
  },
  menuHeight: number,
  viewport: { width: number; height: number },
): {
  top: number;
  left: number;
  maxHeight: number;
  placement: "below" | "above";
} {
  const spaceBelow = viewport.height - anchor.bottom - MEHR_MENU_VIEWPORT_PAD_PX;
  const spaceAbove = anchor.top - MEHR_MENU_VIEWPORT_PAD_PX;
  const preferBelow =
    spaceBelow >= Math.min(menuHeight, 160) || spaceBelow >= spaceAbove;
  const maxHeight = Math.min(
    MEHR_MENU_MAX_HEIGHT_PX,
    Math.max(120, preferBelow ? spaceBelow : spaceAbove),
  );
  const top = preferBelow
    ? anchor.bottom + 4
    : Math.max(
        MEHR_MENU_VIEWPORT_PAD_PX,
        anchor.top - 4 - Math.min(menuHeight, maxHeight),
      );
  const left = Math.min(
    Math.max(MEHR_MENU_VIEWPORT_PAD_PX, anchor.right - MEHR_MENU_WIDTH_PX),
    viewport.width - MEHR_MENU_WIDTH_PX - MEHR_MENU_VIEWPORT_PAD_PX,
  );
  return {
    top,
    left,
    maxHeight,
    placement: preferBelow ? "below" : "above",
  };
}

/** Labels that must remain visible in Mehr at desktop (xl) widths. */
export function mehrOverflowLabelsAlwaysVisible(
  capabilities: TournamentQuickActionCapabilities,
): string[] {
  return resolveMehrMenuDefs(capabilities)
    .filter((def) => !def.primaryWide)
    .map((def) => def.label);
}
