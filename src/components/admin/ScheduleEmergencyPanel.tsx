"use client";

import { useMemo, useState } from "react";
import {
  AdminCard,
  adminPrimaryButtonClass,
  adminSecondaryButtonClass,
} from "@/components/admin/AdminPanel";
import {
  applyEmergencyMoveAction,
  applyEmergencyPartialOptimizeAction,
  applyEmergencySubstituteAction,
  applyEmergencySwapAction,
  listEmergencyWindowsAction,
  previewEmergencyMoveAction,
  previewEmergencyPartialOptimizeAction,
  previewEmergencySubstituteAction,
  previewEmergencySwapAction,
} from "@/lib/db/emergency-schedule-actions";
import { isoToDatetimeLocal } from "@/lib/schedule/datetime";
import type { TournamentFieldRecord, TournamentMatchRecord } from "@/types/schedule";

type Props = {
  tournamentId: string;
  matches: TournamentMatchRecord[];
  fields: TournamentFieldRecord[];
  teamLabels: Record<string, string>;
  canScheduleManage: boolean;
};

function labelFor(match: TournamentMatchRecord, teamLabels: Record<string, string>) {
  const home = match.homeApplicationId ?? match.homeExternalTeamId ?? "";
  const away = match.awayApplicationId ?? match.awayExternalTeamId ?? "";
  return `${teamLabels[home] ?? home ?? "offen"} – ${teamLabels[away] ?? away ?? "offen"}`;
}

export function ScheduleEmergencyPanel({
  tournamentId,
  matches,
  fields,
  teamLabels,
  canScheduleManage,
}: Props) {
  const openMatches = useMemo(
    () => matches.filter((match) => match.status === "scheduled" && !match.pausedAt && !match.manualOverride),
    [matches],
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [moveId, setMoveId] = useState(openMatches[0]?.id ?? "");
  const [moveField, setMoveField] = useState(fields[0]?.id ?? "");
  const [moveTime, setMoveTime] = useState(isoToDatetimeLocal(openMatches[0]?.scheduledAt ?? null));
  const [swapA, setSwapA] = useState(openMatches[0]?.id ?? "");
  const [swapB, setSwapB] = useState(openMatches[1]?.id ?? "");
  const [fromTeam, setFromTeam] = useState("");
  const [toTeam, setToTeam] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [previewText, setPreviewText] = useState<string | null>(null);

  if (!canScheduleManage) {
    return null;
  }

  const teamOptions = Object.entries(teamLabels);

  async function run(task: () => Promise<{ error: string | null; notice: string | null; preview?: { patches: unknown[] } | null; windows?: unknown[] }>) {
    setPending(true);
    setError(null);
    setNotice(null);
    const result = await task();
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setNotice(result.notice);
    if (result.preview) {
      setPreviewText(`${result.preview.patches.length} Änderungen in der Vorschau.`);
    }
    if (result.windows) {
      setPreviewText(`${result.windows.length} freie Fenster.`);
    }
  }

  return (
    <AdminCard title="Notfall-Spielplan">
      <p className="text-[13px] leading-relaxed text-muted">
        Mannschaftsersatz, einzelnes Verschieben, Feldtausch und sichere Teiloptimierung.
        Jede Speicherung braucht eine Vorschau und eine ausdrückliche Bestätigung.
        Live-, pausierte, beendete und manuell fixierte Spiele bleiben unverändert.
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <p className="text-[13px] font-semibold text-ink">Spiel verschieben</p>
          <select className="w-full border border-line px-2 py-2 text-[13px]" value={moveId} onChange={(e) => setMoveId(e.target.value)}>
            {openMatches.map((match) => (
              <option key={match.id} value={match.id}>{labelFor(match, teamLabels)}</option>
            ))}
          </select>
          <select className="w-full border border-line px-2 py-2 text-[13px]" value={moveField} onChange={(e) => setMoveField(e.target.value)}>
            {fields.map((field) => (
              <option key={field.id} value={field.id}>{field.name}</option>
            ))}
          </select>
          <input className="w-full border border-line px-2 py-2 text-[13px]" type="datetime-local" value={moveTime} onChange={(e) => setMoveTime(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={adminSecondaryButtonClass} disabled={pending} onClick={() => void run(() => previewEmergencyMoveAction(tournamentId, moveId, moveField, moveTime))}>Vorschau</button>
            <button type="button" className={adminPrimaryButtonClass} disabled={pending} onClick={() => void run(() => applyEmergencyMoveAction(tournamentId, moveId, moveField, moveTime, true))}>Bestätigen</button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-semibold text-ink">Felder tauschen</p>
          <select className="w-full border border-line px-2 py-2 text-[13px]" value={swapA} onChange={(e) => setSwapA(e.target.value)}>
            {openMatches.map((match) => (
              <option key={match.id} value={match.id}>{labelFor(match, teamLabels)}</option>
            ))}
          </select>
          <select className="w-full border border-line px-2 py-2 text-[13px]" value={swapB} onChange={(e) => setSwapB(e.target.value)}>
            {openMatches.map((match) => (
              <option key={match.id} value={match.id}>{labelFor(match, teamLabels)}</option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={adminSecondaryButtonClass} disabled={pending} onClick={() => void run(() => previewEmergencySwapAction(tournamentId, swapA, swapB))}>Vorschau</button>
            <button type="button" className={adminPrimaryButtonClass} disabled={pending} onClick={() => void run(() => applyEmergencySwapAction(tournamentId, swapA, swapB, true))}>Bestätigen</button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-semibold text-ink">Mannschaft ersetzen</p>
          <select className="w-full border border-line px-2 py-2 text-[13px]" value={fromTeam} onChange={(e) => setFromTeam(e.target.value)}>
            <option value="">Bisherige Mannschaft</option>
            {teamOptions.map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
          <select className="w-full border border-line px-2 py-2 text-[13px]" value={toTeam} onChange={(e) => setToTeam(e.target.value)}>
            <option value="">Ersatzmannschaft</option>
            {teamOptions.map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={adminSecondaryButtonClass} disabled={pending} onClick={() => void run(() => previewEmergencySubstituteAction(tournamentId, fromTeam, toTeam))}>Vorschau</button>
            <button type="button" className={adminPrimaryButtonClass} disabled={pending} onClick={() => void run(() => applyEmergencySubstituteAction(tournamentId, fromTeam, toTeam, true))}>Bestätigen</button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-semibold text-ink">Teiloptimierung offener Spiele</p>
          <div className="max-h-40 overflow-auto border border-line p-2 text-[13px]">
            {openMatches.map((match) => (
              <label key={match.id} className="flex items-center gap-2 py-1">
                <input
                  type="checkbox"
                  checked={selected.includes(match.id)}
                  onChange={(event) =>
                    setSelected((current) =>
                      event.target.checked ? [...current, match.id] : current.filter((id) => id !== match.id),
                    )
                  }
                />
                {labelFor(match, teamLabels)}
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={adminSecondaryButtonClass} disabled={pending} onClick={() => void run(() => previewEmergencyPartialOptimizeAction(tournamentId, selected))}>Vorschau</button>
            <button type="button" className={adminPrimaryButtonClass} disabled={pending} onClick={() => void run(() => applyEmergencyPartialOptimizeAction(tournamentId, selected, true))}>Bestätigen</button>
            <button type="button" className={adminSecondaryButtonClass} disabled={pending} onClick={() => void run(() => listEmergencyWindowsAction(tournamentId))}>Freie Fenster</button>
          </div>
        </div>
      </div>

      {previewText ? <p className="mt-3 text-[13px] text-ink">{previewText}</p> : null}
      {notice ? <p className="mt-2 text-[13px] text-ink">{notice}</p> : null}
      {error ? <p className="mt-2 text-[13px] text-[#9a2b2b]" role="alert">{error}</p> : null}
    </AdminCard>
  );
}
