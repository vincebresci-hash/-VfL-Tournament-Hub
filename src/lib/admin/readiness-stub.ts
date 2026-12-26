/**
 * Release 7.1.2 Module A — readiness stub for Module B prep only.
 *
 * NO full readiness logic. NO invented green statuses. NO fake percentages
 * presented as real data. Module B will replace the stub evaluator.
 */

export const READINESS_STATUS_CODES = [
  "unknown",
  "ready",
  "attention",
  "blocked",
] as const;

export type ReadinessStatusCode = (typeof READINESS_STATUS_CODES)[number];

export type ReadinessChipModel = {
  /** Always `unknown` until Module B ships a real evaluator. */
  code: ReadinessStatusCode;
  /** Short German label for UI chips. */
  label: string;
  /** True when the value is a placeholder, not a scored readiness. */
  provisional: boolean;
  /** Never a fake confidence; reserved for Module B. */
  scorePercent: null;
};

export const READINESS_STUB_CHIP: ReadinessChipModel = {
  code: "unknown",
  label: "Noch nicht geprüft",
  provisional: true,
  scorePercent: null,
};

/**
 * Phase-1 stub: always returns provisional `unknown`.
 * Call sites may render the chip; they must not invent ready/blocked.
 */
export function getReadinessStubChip(
  _tournamentId?: string,
): ReadinessChipModel {
  return READINESS_STUB_CHIP;
}
