export { optimizeSchedule, mapRecordToOptimizerMatch } from "@/lib/schedule/optimize/engine";
export { buildScheduleOptimizerPreview } from "@/lib/schedule/optimize/preview";
export { collectHardReasons, evaluateConflicts, isHardFeasible } from "@/lib/schedule/optimize/constraints";
export { computeSoftMetrics, computeTeamRests, computeChangedMatches } from "@/lib/schedule/optimize/metrics";
export type {
  OptimizerPreview,
  OptimizerVariantResult,
  OptimizerInput,
  OptimizerMatch,
} from "@/lib/schedule/optimize/types";
