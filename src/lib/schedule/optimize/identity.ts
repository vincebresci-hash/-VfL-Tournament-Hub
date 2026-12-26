import type { OptimizerMatch } from "@/lib/schedule/optimize/types";
import { pairingKey } from "@/lib/schedule/league-pairing-guard";

export function matchTeamIds(match: Pick<OptimizerMatch, "homeId" | "awayId">): string[] {
  return [match.homeId, match.awayId].filter((id): id is string => Boolean(id));
}

export function optimizerPairingKey(match: Pick<OptimizerMatch, "homeId" | "awayId">): string | null {
  if (!match.homeId || !match.awayId) {
    return null;
  }
  return pairingKey(match.homeId, match.awayId);
}

export function isFrozenMatch(match: OptimizerMatch): boolean {
  if (match.status === "live" || match.status === "completed" || match.status === "cancelled") {
    return true;
  }
  if (match.pausedAt) {
    return true;
  }
  if (match.manualOverride) {
    return true;
  }
  return false;
}

export function windowsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function parseMs(iso: string | null | undefined): number | null {
  if (!iso) {
    return null;
  }
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}
