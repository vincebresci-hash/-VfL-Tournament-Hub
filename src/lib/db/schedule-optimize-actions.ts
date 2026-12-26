"use server";

/**
 * Release 7.1.2 Module C — read-only schedule optimizer preview.
 * Zero mutation: SELECT/auth + pure optimizer only.
 */

import { requireScheduleManage } from "@/lib/rbac/action-access";
import { isScheduleOptimizerPreviewEnabled } from "@/lib/admin/optimizer-preview-gate";
import { createClient } from "@/lib/supabase/server";
import { toUserFacingDbError } from "@/lib/db/errors";
import { getAdminTournamentStage } from "@/lib/db/schedule-queries";
import { readStoredCompetitionFormat } from "@/lib/db/competition-format-read";
import { buildScheduleOptimizerPreview } from "@/lib/schedule/optimize/preview";
import type { OptimizerPreview } from "@/lib/schedule/optimize/types";

export type PreviewScheduleOptimizeResult = {
  preview: OptimizerPreview | null;
  error: string | null;
};

export async function previewScheduleOptimizeAction(
  tournamentId: string,
): Promise<PreviewScheduleOptimizeResult> {
  if (!isScheduleOptimizerPreviewEnabled()) {
    return { preview: null, error: "Die Spielplan-Optimierung ist für den Produktivbetrieb nicht freigeschaltet." };
  }

  const access = await requireScheduleManage();
  if (access.error) {
    return { preview: null, error: access.error };
  }

  const id = tournamentId.trim();
  if (!id) {
    return { preview: null, error: "Turnier-ID fehlt." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .select(
      "id, date, start_time, match_duration_minutes, break_minutes, minimum_rest_minutes, lunch_break_start, lunch_break_end",
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return {
      preview: null,
      error: toUserFacingDbError("Das Turnier wurde nicht gefunden.", error),
    };
  }

  const stage = await getAdminTournamentStage(id);
  if (!stage.ready) {
    return { preview: null, error: "Der Spielplan konnte nicht geladen werden." };
  }
  if (stage.matches.length === 0) {
    return { preview: null, error: "Es gibt noch keinen Spielplan zum Optimieren." };
  }

  const formatRead = await readStoredCompetitionFormat(id);
  const rawFormat = formatRead.status === "ok" ? formatRead.competitionFormat : null;
  const format =
    rawFormat === "round-robin" ||
    rawFormat === "groups-knockout" ||
    rawFormat === "champions-league" ||
    rawFormat === "bambini"
      ? rawFormat
      : null;

  const preview = buildScheduleOptimizerPreview({
    format,
    date: data.date,
    startTime: data.start_time,
    durationMinutes: data.match_duration_minutes ?? 12,
    breakMinutes: data.break_minutes ?? 3,
    minimumRestMinutes: data.minimum_rest_minutes ?? 15,
    lunchStart: data.lunch_break_start ?? null,
    lunchEnd: data.lunch_break_end ?? null,
    matches: stage.matches,
    fields: stage.fields,
    expectedMatchCount: stage.matches.length,
    dual3v3: format === "bambini" && stage.fields.length >= 2,
  });

  return { preview, error: null };
}
