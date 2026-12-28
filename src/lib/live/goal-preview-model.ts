/** Pure simulation only. This module never writes game data or infers real goals from snapshots. */
export type PreviewSide = "home" | "away";
export type PreviewSponsorMode = "main" | "fixed" | "rotate" | "none";
export type PreviewGoal = {
  id: number;
  side: PreviewSide;
  elapsedSeconds: number;
  score: { home: number; away: number };
  sponsorId: string | null;
};

export function previewScore(goals: readonly PreviewGoal[]) {
  return goals.at(-1)?.score ?? { home: 0, away: 0 };
}

export function previewGoalSponsor(
  mode: PreviewSponsorMode,
  selectedIds: readonly string[],
  goalsAlreadyRecorded: number,
  mainSponsorId: string | null = null,
): string | null {
  if (mode === "main") return mainSponsorId || null;
  const available = [...new Set(selectedIds.filter(Boolean))];
  if (mode === "none" || !available.length) return null;
  return available[mode === "rotate" ? goalsAlreadyRecorded % available.length : 0] ?? null;
}

export function appendPreviewGoal(
  goals: readonly PreviewGoal[],
  side: PreviewSide,
  elapsedSeconds: number,
  sponsorId: string | null,
  id: number,
): PreviewGoal[] {
  const score = previewScore(goals);
  return [...goals, {
    id,
    side,
    elapsedSeconds: Math.max(goals.at(-1)?.elapsedSeconds ?? 0, Math.min(540, Math.max(0, Math.floor(elapsedSeconds)))),
    score: { home: score.home + Number(side === "home"), away: score.away + Number(side === "away") },
    sponsorId,
  }];
}

export function previewClockText(seconds: number) {
  return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
}

/** Field helpers may suppress presentation but cannot override disabled admin features. */
export function previewTickerVisibility(adminAnimation: boolean, adminHistory: boolean, fieldEnabled: boolean) {
  const available = adminAnimation || adminHistory;
  return { available, active: available && fieldEnabled, animation: adminAnimation && fieldEnabled, history: adminHistory && fieldEnabled };
}
