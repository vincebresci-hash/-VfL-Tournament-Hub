import { adminStatusBadgeClass } from "@/components/admin/AdminPanel";
import {
  TOURNAMENT_OPS_STATUS_LABELS,
  type TournamentOpsStatus,
} from "@/lib/admin/tournament-ops-status";
import { cn } from "@/lib/cn";

const TONE: Record<TournamentOpsStatus, string> = {
  running: "bg-brand-yellow/90 text-navy",
  paused: "bg-[#fff3cd] text-[#7a5b00]",
  "live-published": "bg-[#e8f1fb] text-brand-blue",
  upcoming: "bg-surface text-muted",
  completed: "bg-[#e8eaee] text-muted",
};

export function TournamentOpsStatusBadge({
  status,
}: {
  status: TournamentOpsStatus;
}) {
  return (
    <span
      className={cn(adminStatusBadgeClass, TONE[status])}
      data-ops-status={status}
    >
      {TOURNAMENT_OPS_STATUS_LABELS[status]}
    </span>
  );
}
