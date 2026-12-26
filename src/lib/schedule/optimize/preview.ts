import { berlinWallTimeToIso, normalizeClock, wallTimeOnDate } from "@/lib/schedule/datetime";
import { optimizeSchedule, mapRecordToOptimizerMatch } from "@/lib/schedule/optimize/engine";
import type { OptimizerCompetitionFormat, OptimizerPreview } from "@/lib/schedule/optimize/types";
import type { TournamentFieldRecord, TournamentMatchRecord } from "@/types/schedule";

export type BuildOptimizerPreviewInput = {
  format: OptimizerCompetitionFormat;
  date: string;
  startTime: string | null;
  durationMinutes: number;
  breakMinutes: number;
  minimumRestMinutes: number;
  lunchStart: string | null;
  lunchEnd: string | null;
  matches: TournamentMatchRecord[];
  fields: TournamentFieldRecord[];
  nowIso?: string;
  expectedMatchCount?: number | null;
  expectedLeagueMatchCount?: number | null;
  dual3v3?: boolean;
  maxMs?: number;
  maxIterations?: number;
};

export function buildScheduleOptimizerPreview(input: BuildOptimizerPreviewInput): OptimizerPreview {
  const startClock = normalizeClock(input.startTime, "09:00");
  const startIso = berlinWallTimeToIso(input.date, startClock);
  const lunchStart = wallTimeOnDate(input.date, input.lunchStart);
  const lunchEnd = wallTimeOnDate(input.date, input.lunchEnd);
  const dual3v3 =
    input.dual3v3 ??
    (input.format === "bambini" && input.fields.length >= 2);

  return optimizeSchedule({
    format: input.format,
    matches: input.matches.map(mapRecordToOptimizerMatch),
    fields: input.fields.map((field) => ({
      id: field.id,
      name: field.name,
      sortOrder: field.sortOrder,
    })),
    settings: {
      startIso,
      durationMinutes: input.durationMinutes,
      breakMinutes: input.breakMinutes,
      minimumRestMinutes: input.minimumRestMinutes,
      lunchStartIso: lunchStart ? lunchStart.toISOString() : null,
      lunchEndIso: lunchEnd ? lunchEnd.toISOString() : null,
      preferredRestMinutes: input.minimumRestMinutes * 2,
      maxMs: input.maxMs,
      maxIterations: input.maxIterations,
    },
    nowIso: input.nowIso ?? startIso,
    expectedMatchCount: input.expectedMatchCount ?? null,
    expectedLeagueMatchCount: input.expectedLeagueMatchCount ?? null,
    dual3v3,
  });
}
