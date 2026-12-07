"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ParticipantDisplayNameEditor } from "@/components/admin/ParticipantDisplayNameEditor";
import { adminCardShellClass } from "@/components/admin/AdminPanel";
import type { TournamentParticipant } from "@/lib/tournament-participants";

/**
 * Compact schedule-side rename entry points. KO placeholders are never listed
 * here — only concrete confirmed participants.
 */
export function ScheduleTeamRenameStrip({
  tournamentId,
  participants,
  canEdit,
}: {
  tournamentId: string;
  participants: TournamentParticipant[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...participants].sort((a, b) => a.displayName.localeCompare(b.displayName, "de")),
    [participants],
  );

  if (!canEdit || sorted.length === 0) {
    return null;
  }

  const editing = sorted.find((entry) => entry.id === editingId) ?? null;

  return (
    <section className={`${adminCardShellClass} p-4`} data-schedule-team-rename="">
      <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
        Schnellbearbeitung Mannschaftsnamen
      </p>
      <p className="mt-1 text-[12px] text-muted">
        Änderung gilt für alle Spiele dieser Mannschaft im Turnier. K.-o.-Platzhalter sind nicht
        bearbeitbar.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {sorted.map((participant) => (
          <button
            key={participant.id}
            type="button"
            className="inline-flex h-9 max-w-full items-center gap-2 border border-line px-3 text-[12px] font-semibold text-ink"
            onClick={() =>
              setEditingId((current) => (current === participant.id ? null : participant.id))
            }
            title="Teamname bearbeiten"
          >
            <span className="truncate">{participant.displayName}</span>
            <span aria-hidden="true">✎</span>
          </button>
        ))}
      </div>
      {error ? (
        <p className="mt-2 text-[13px] text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-2 text-[13px] text-ink" role="status">
          {notice}
        </p>
      ) : null}
      {editing ? (
        <ParticipantDisplayNameEditor
          key={`${editing.id}:${editing.displayNameOverride ?? ""}:${editing.displayName}`}
          tournamentId={tournamentId}
          participant={editing}
          compact
          onCancel={() => setEditingId(null)}
          onDone={(result) => {
            setError(result.error);
            setNotice(
              [result.notice, result.duplicateWarning].filter(Boolean).join(" ") || null,
            );
            if (!result.error) {
              setEditingId(null);
              router.refresh();
            }
          }}
        />
      ) : null}
    </section>
  );
}
