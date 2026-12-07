"use client";

import { useEffect, useState, useTransition } from "react";
import {
  adminCardShellClass,
  adminCompactPrimaryButtonClass,
  adminCompactSecondaryButtonClass,
  adminFilterControlClass,
  adminSectionTitleClass,
} from "@/components/admin/AdminPanel";
import { ParticipantClubLogo } from "@/components/tournaments/ParticipantClubLogo";
import { updateTournamentParticipantDisplayNameAction } from "@/lib/db/tournament-participants-actions";
import {
  TEAM_DISPLAY_NAME_MAX_LENGTH,
} from "@/lib/schedule/tournament-display-name";
import type { TournamentParticipant } from "@/lib/tournament-participants";

type ParticipantDisplayNameEditorProps = {
  tournamentId: string;
  participant: TournamentParticipant;
  /** Official Hub club name when known; falls back to participant.clubName. */
  officialClubName?: string | null;
  compact?: boolean;
  onDone: (result: {
    error: string | null;
    notice: string | null;
    duplicateWarning: string | null;
  }) => void;
  onCancel: () => void;
};

export function ParticipantDisplayNameEditor({
  tournamentId,
  participant,
  officialClubName,
  compact = false,
  onDone,
  onCancel,
}: ParticipantDisplayNameEditorProps) {
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState(
    participant.displayNameOverride ?? participant.displayName,
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  useEffect(() => {
    setValue(participant.displayNameOverride ?? participant.displayName);
  }, [participant.displayName, participant.displayNameOverride]);

  const official = (officialClubName ?? participant.clubName).trim() || "—";
  const original =
    participant.originalTeamName?.trim() ||
    participant.teamName?.trim() ||
    participant.displayName;

  function save(reset = false) {
    setLocalError(null);
    setDuplicateWarning(null);
    startTransition(async () => {
      const result = await updateTournamentParticipantDisplayNameAction({
        tournamentId,
        applicationId: participant.applicationId,
        externalTeamId: participant.externalTeamId,
        displayName: reset ? null : value,
        reset,
      });
      if (result.error) {
        setLocalError(result.error);
        onDone({
          error: result.error,
          notice: null,
          duplicateWarning: null,
        });
        return;
      }
      setDuplicateWarning(result.duplicateWarning);
      onDone({
        error: null,
        notice: result.notice,
        duplicateWarning: result.duplicateWarning,
      });
    });
  }

  return (
    <div
      className={`${adminCardShellClass} mt-3 ${compact ? "p-3" : "p-4"}`}
      data-participant-display-name-editor=""
    >
      <div className="flex items-start gap-3">
        <ParticipantClubLogo logoUrl={participant.logoUrl} clubName={participant.clubName} />
        <div className="min-w-0 flex-1">
          <p className={adminSectionTitleClass}>Teamname bearbeiten</p>
          <p className="mt-1 text-[12px] text-muted">
            Der Mannschaftsname wird für dieses Turnier geändert und automatisch im Spielplan, in
            Tabellen, PDFs und auf der Live-Seite übernommen.
          </p>
        </div>
      </div>

      <dl className="mt-4 grid gap-2 text-[13px]">
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
            Offizieller Vereinsname
          </dt>
          <dd className="mt-0.5 text-ink">{official}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
            Ursprünglicher Mannschaftsname
          </dt>
          <dd className="mt-0.5 text-ink">{original}</dd>
        </div>
      </dl>

      <label className="mt-4 block">
        <span className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
          Turnierbezogener Anzeigename
        </span>
        <input
          className={`${adminFilterControlClass} mt-1 w-full`}
          value={value}
          maxLength={TEAM_DISPLAY_NAME_MAX_LENGTH}
          disabled={pending}
          onChange={(event) => setValue(event.target.value)}
          aria-label="Turnierbezogener Anzeigename"
        />
      </label>

      {localError ? (
        <p className="mt-2 text-[13px] text-red-700" role="alert">
          {localError}
        </p>
      ) : null}
      {duplicateWarning ? (
        <p className="mt-2 text-[13px] text-amber-800" role="status">
          {duplicateWarning}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className={adminCompactPrimaryButtonClass}
          disabled={pending}
          onClick={() => save(false)}
        >
          Speichern
        </button>
        <button
          type="button"
          className={adminCompactSecondaryButtonClass}
          disabled={pending}
          onClick={onCancel}
        >
          Abbrechen
        </button>
        <button
          type="button"
          className={adminCompactSecondaryButtonClass}
          disabled={pending}
          onClick={() => save(true)}
        >
          Auf ursprünglichen Namen zurücksetzen
        </button>
      </div>
    </div>
  );
}
