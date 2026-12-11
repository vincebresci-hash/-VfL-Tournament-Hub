import {
  getReadinessStubChip,
  type ReadinessChipModel,
} from "@/lib/admin/readiness-stub";
import { adminStatusBadgeClass } from "@/components/admin/AdminPanel";

/**
 * Module A prep for Module B — always provisional `unknown`.
 * Must not display invented percentages as real readiness.
 */
export function ReadinessStubChip({
  tournamentId,
  model,
}: {
  tournamentId?: string;
  model?: ReadinessChipModel;
}) {
  const chip = model ?? getReadinessStubChip(tournamentId);
  return (
    <span
      className={`${adminStatusBadgeClass} bg-surface text-muted`}
      data-readiness-code={chip.code}
      data-readiness-provisional={chip.provisional ? "true" : "false"}
      title="Readiness-Bewertung folgt in Phase 2"
    >
      {chip.label}
    </span>
  );
}
