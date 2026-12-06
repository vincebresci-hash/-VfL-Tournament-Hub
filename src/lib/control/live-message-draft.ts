import {
  formatDelayLabel,
  formatPredictionClock,
  type TimePredictionModel,
} from "@/lib/control/time-predictions";
import type { LiveMessageInput } from "@/types/live-messages";

/**
 * Release 7.1E — pure builder for the "Draft Verspätungs-Hinweis" text.
 *
 * It only PRODUCES draft input. Persisting is done by
 * `draftDelayMessageFromPrediction` (status=draft). Nothing here, and nothing
 * calling it, may publish a message automatically.
 */

/** Minimum overall/field delay (minutes) that justifies a draft. */
export const DELAY_DRAFT_MIN_MINUTES = 5;

export type DelayDraftResult =
  | { ok: true; input: LiveMessageInput; maxDelayMinutes: number }
  | { ok: false; reason: "no-delay" };

export function buildDelayDraftFromPrediction(
  model: TimePredictionModel,
  fields: Array<{ id: string; name: string }>,
  options: { minMinutes?: number } = {},
): DelayDraftResult {
  const min = options.minMinutes ?? DELAY_DRAFT_MIN_MINUTES;
  const overall = Math.max(
    model.summary.tournamentDelayMinutes,
    model.summary.maxDelayMinutes,
  );
  if (overall < min) {
    return { ok: false, reason: "no-delay" };
  }

  const fieldNameById = new Map(fields.map((field) => [field.id, field.name]));
  const delayedFields = model.fields
    .filter((field) => field.fieldId && field.delayMinutes >= min)
    .map((field) => ({
      name: fieldNameById.get(field.fieldId as string) ?? "Feld",
      minutes: field.delayMinutes,
    }));

  const lines: string[] = [
    `Der Spielplan hat aktuell eine Verspätung von etwa ${overall} Minuten.`,
  ];
  if (delayedFields.length > 0) {
    lines.push(
      `Betroffen: ${delayedFields
        .map((field) => `${field.name} (${formatDelayLabel(field.minutes)})`)
        .join(", ")}.`,
    );
  }
  if (model.summary.predictedTournamentEnd) {
    lines.push(
      `Voraussichtliches Turnierende: ${formatPredictionClock(model.summary.predictedTournamentEnd)}.`,
    );
  }
  lines.push("Wir bitten um Verständnis.");

  return {
    ok: true,
    maxDelayMinutes: overall,
    input: {
      category: "delay",
      audience: "public",
      fieldId: null,
      title: "Verspätung im Turnierablauf",
      body: lines.join("\n"),
      pinned: false,
      surfaceLive: true,
      surfaceArena: false,
    },
  };
}
