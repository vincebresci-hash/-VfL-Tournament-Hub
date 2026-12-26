/**
 * Release 7.1.2 Module A — shared tournament quick-action catalog.
 * Pure helpers only (no React, no DB). URLs never embed helper secrets.
 */

import {
  compareTournamentsByOps,
  type TournamentOpsStatus,
} from "@/lib/admin/tournament-ops-status";

export type TournamentQuickActionId =
  | "spielsteuerung"
  | "helferzugaenge"
  | "helfer-qr"
  | "public-live"
  | "copy-live-link"
  | "public-qr"
  | "spielplan"
  | "spielplan-pdf"
  | "oeffnen"
  | "bearbeiten"
  | "bewerbungen";

export type TournamentQuickActionKind = "link" | "external" | "copy";

export type TournamentQuickActionDef = {
  id: TournamentQuickActionId;
  label: string;
  /** Security / audience note for UI + tests. */
  audience: "admin" | "public" | "helper-admin";
  kind: TournamentQuickActionKind;
  /** Always shown inline on all breakpoints. */
  primary: boolean;
  /** Extra inline on xl+; folded into Mehr on smaller screens. */
  primaryWide?: boolean;
  /** Optional permission gate beyond tournaments.view. */
  requires?: "tournaments.manage" | "applications.view";
};

/** Full agreed action set — order is display order within primary / mehr groups. */
export const TOURNAMENT_QUICK_ACTION_DEFS: readonly TournamentQuickActionDef[] = [
  {
    id: "spielsteuerung",
    label: "Spielsteuerung",
    audience: "admin",
    kind: "link",
    primary: true,
  },
  {
    id: "helferzugaenge",
    label: "Helferzugänge",
    audience: "helper-admin",
    kind: "link",
    primary: true,
  },
  {
    id: "helfer-qr",
    label: "Helfer-QR-Code",
    audience: "helper-admin",
    kind: "link",
    primary: false,
    primaryWide: true,
  },
  {
    id: "public-live",
    label: "Live-Ansicht",
    audience: "public",
    kind: "external",
    primary: true,
  },
  {
    id: "copy-live-link",
    label: "Live-Link kopieren",
    audience: "public",
    kind: "copy",
    primary: false,
    primaryWide: true,
  },
  {
    id: "public-qr",
    label: "Öffentlicher QR-Code",
    audience: "public",
    kind: "external",
    primary: false,
    primaryWide: true,
  },
  {
    id: "spielplan",
    label: "Spielplan",
    audience: "admin",
    kind: "link",
    primary: true,
  },
  {
    id: "spielplan-pdf",
    label: "Spielplan-PDF",
    audience: "admin",
    kind: "link",
    primary: false,
  },
  {
    id: "oeffnen",
    label: "Öffnen",
    audience: "admin",
    kind: "link",
    primary: false,
  },
  {
    id: "bearbeiten",
    label: "Bearbeiten",
    audience: "admin",
    kind: "link",
    primary: false,
    requires: "tournaments.manage",
  },
  {
    id: "bewerbungen",
    label: "Bewerbungen",
    audience: "admin",
    kind: "link",
    primary: false,
    requires: "applications.view",
  },
] as const;

export const HELPER_ACCESS_PANEL_HASH = "helfer-zugaenge";

export type TournamentQuickActionTarget = {
  id: string;
  slug: string;
};

export type TournamentQuickActionCapabilities = {
  canManageTournaments: boolean;
  canViewApplications: boolean;
};

export function isQuickActionAllowed(
  def: TournamentQuickActionDef,
  caps: TournamentQuickActionCapabilities,
): boolean {
  if (def.requires === "tournaments.manage") {
    return caps.canManageTournaments;
  }
  if (def.requires === "applications.view") {
    return caps.canViewApplications;
  }
  return true;
}

export function publicLivePath(tournamentId: string): string {
  return `/live/${tournamentId}`;
}

export function publicLiveQrPath(tournamentId: string): string {
  return `/live/${tournamentId}/qr`;
}

export function buildTournamentQuickActionHref(
  actionId: TournamentQuickActionId,
  target: TournamentQuickActionTarget,
): string | null {
  const { id, slug } = target;
  switch (actionId) {
    case "spielsteuerung":
      return `/admin/turniere/${id}/steuerung`;
    case "helferzugaenge":
    case "helfer-qr":
      return `/admin/turniere/${id}/steuerung#${HELPER_ACCESS_PANEL_HASH}`;
    case "public-live":
      return publicLivePath(id);
    case "public-qr":
      return publicLiveQrPath(id);
    case "spielplan":
      return `/admin/turniere/${id}/spielplan`;
    case "spielplan-pdf":
      return `/admin/turniere/${id}/spielplan/pdf`;
    case "oeffnen":
      return `/admin/turniere/${id}`;
    case "bearbeiten":
      return `/admin/turniere/${id}/bearbeiten`;
    case "bewerbungen":
      return `/admin/bewerbungen?turnier=${encodeURIComponent(slug)}`;
    case "copy-live-link":
      return null;
    default: {
      const _exhaustive: never = actionId;
      return _exhaustive;
    }
  }
}

/** Sort for dashboard/list: running first, then upcoming by date+start, then finished. */
export function compareTournamentsForQuickControl<
  T extends {
    name: string;
    date: string;
    startTime?: string | null;
    opsStatus?: TournamentOpsStatus;
    livePublishedAt?: string | null;
    status?: string;
  },
>(a: T, b: T): number {
  const aOps =
    a.opsStatus ??
    (a.status === "completed"
      ? "completed"
      : a.livePublishedAt
        ? "live-published"
        : "upcoming");
  const bOps =
    b.opsStatus ??
    (b.status === "completed"
      ? "completed"
      : b.livePublishedAt
        ? "live-published"
        : "upcoming");
  return compareTournamentsByOps(
    { name: a.name, date: a.date, startTime: a.startTime, opsStatus: aOps },
    { name: b.name, date: b.date, startTime: b.startTime, opsStatus: bOps },
  );
}
