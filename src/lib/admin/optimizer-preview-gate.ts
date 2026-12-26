/**
 * Phase 3 optimizer preview is not a production operations surface.
 * Apply remains disabled. Preview UI stays off unless explicitly enabled.
 */
export function isScheduleOptimizerPreviewEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.VFL_SCHEDULE_OPTIMIZER_PREVIEW === "1";
}
