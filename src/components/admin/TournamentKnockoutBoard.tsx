"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import {
  AdminCard,
  AdminEmpty,
  adminCardShellClass,
  adminDestructiveButtonClass,
  adminSectionTitleClass,
} from "@/components/admin/AdminPanel";
import { Field, SelectInput, TextInput } from "@/components/apply/FormControls";
import {
  completeTournamentAction,
  deleteTournamentKnockoutAction,
  fillChampionsLeagueKnockoutQualifiersAction,
  generateKnockoutAction,
  saveChampionsLeagueKnockoutPlanAction,
  saveKnockoutMatchAction,
  saveKnockoutResultAction,
} from "@/lib/db/knockout-actions";
import { isoToDatetimeLocal, formatBerlinClock } from "@/lib/schedule/datetime";
import {
  computeKnockoutPlacements,
  isGroupStageComplete,
  knockoutRoundLabel,
  resolveKnockoutOutcome,
  type KnockoutFormat,
  type KnockoutOptions,
} from "@/lib/schedule/knockout";
import { buildLeagueQualificationPreview } from "@/lib/schedule/league-knockout-preview";
import { buildKnockoutQualificationPreview } from "@/lib/schedule/knockout-preview";
import { buildKnockoutPlaceholderBracket } from "@/lib/schedule/knockout-placeholders";
import { formatGoals } from "@/lib/schedule/standings";
import { teamLabel } from "@/lib/schedule/names";
import {
  matchSideParticipantId,
  scheduleParticipantId,
} from "@/lib/schedule/admin";
import type { TournamentParticipant } from "@/lib/tournament-participants";
import type { AdminTournamentRecord } from "@/types/admin";
import type {
  DecidedBy,
  KnockoutRound,
  StandingRow,
  TournamentFieldRecord,
  TournamentGroupRecord,
  TournamentMatchRecord,
} from "@/types/schedule";

type TournamentKnockoutBoardProps = {
  tournament: AdminTournamentRecord;
  groups: TournamentGroupRecord[];
  fields: TournamentFieldRecord[];
  matches: TournamentMatchRecord[];
  memberIdsByGroupId: Record<string, string[]>;
  participants: TournamentParticipant[];
  teamLabels: Record<string, string>;
  leagueSchedule: { matchesPerTeam: number; knockoutCutoff: 4 | 8 | 16 } | null;
};

const bracketColumns: KnockoutRound[][] = [
  ["quarterfinal"],
  ["semifinal"],
  ["final", "third-place"],
];

const placementRounds: KnockoutRound[] = ["placement-5", "placement-7"];

export function TournamentKnockoutBoard({
  tournament,
  groups,
  fields,
  matches,
  memberIdsByGroupId,
  participants,
  teamLabels,
  leagueSchedule,
}: TournamentKnockoutBoardProps) {
  const router = useRouter();
  const knockout = matches.filter((match) => match.phase === "knockout");
  const defaultFormat: KnockoutFormat = leagueSchedule?.knockoutCutoff ?? (groups.length >= 4 ? 8 : 4);
  const matchesByRound = new Map<KnockoutRound, TournamentMatchRecord[]>();
  for (const round of [...bracketColumns.flat(), ...placementRounds]) {
    const items = knockout.filter((match) => match.round === round);
    if (items.length > 0) {
      matchesByRound.set(round, items);
    }
  }
  const [format, setFormat] = useState<KnockoutFormat>(defaultFormat);
  const activeFormat: KnockoutFormat = leagueSchedule?.knockoutCutoff ?? format;
  const [includeThirdPlace, setIncludeThirdPlace] = useState(true);
  const [includePlacement5, setIncludePlacement5] = useState(false);
  const [includePlacement7, setIncludePlacement7] = useState(false);
  const [startAt, setStartAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [forceOpen, setForceOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearPending, setClearPending] = useState(false);

  const placements = computeKnockoutPlacements(knockout);
  const finalMatch = knockout.find((match) => match.round === "final");
  const finalReady = Boolean(finalMatch && resolveKnockoutOutcome(finalMatch).winnerId);

  // C6-G D2: advisory read-only preview from D1 shared planning core (not authoritative).
  const previewOptions: KnockoutOptions = {
    format: activeFormat,
    includeThirdPlace,
    includePlacement5: activeFormat === 8 && includePlacement5,
    includePlacement7: activeFormat === 8 && includePlacement7,
  };
  const leagueGroup = leagueSchedule ? groups[0] : undefined;
  const qualificationPreview = leagueSchedule
    ? buildLeagueQualificationPreview({
        groupId: leagueGroup?.id ?? null,
        memberIds: leagueGroup ? (memberIdsByGroupId[leagueGroup.id] ?? []) : [],
        matches,
        matchesPerTeam: leagueSchedule.matchesPerTeam,
        knockoutCutoff: leagueSchedule.knockoutCutoff,
        options: previewOptions,
      })
    : buildKnockoutQualificationPreview({
        groups,
        memberIdsByGroupId,
        matches,
        options: previewOptions,
      });
  const progress = leagueSchedule
    ? qualificationPreview.progress
    : isGroupStageComplete(groups, memberIdsByGroupId, matches);
  const seedLabelByParticipantId = Object.fromEntries(
    qualificationPreview.qualifiers.map((qualifier) => [
      qualifier.applicationId,
      qualifier.seedLabel,
    ]),
  );

  async function run(task: () => Promise<{ error: string | null; notice?: string | null }>) {
    setPending(true);
    setError(null);
    setNotice(null);
    const result = await task();
    setPending(false);
    if (result.error) {
      setError(result.error);
      return false;
    }
    if (result.notice) {
      setNotice(result.notice);
    }
    router.refresh();
    return true;
  }

  async function generate(forceIncomplete: boolean) {
    await run(() =>
      generateKnockoutAction(tournament.id, {
        format: activeFormat,
        includeThirdPlace,
        includePlacement5,
        includePlacement7,
        forceIncomplete,
        startAt,
      }),
    );
  }

  // CL Release 6.1 §E: plan + persist the full placeholder bracket before any
  // league game, and insert the qualified teams once the league is complete.
  async function savePlan() {
    await run(() =>
      saveChampionsLeagueKnockoutPlanAction(tournament.id, {
        includeThirdPlace,
        includePlacement5,
        includePlacement7,
        startAt,
      }),
    );
  }

  async function fillQualifiers() {
    await run(() => fillChampionsLeagueKnockoutQualifiersAction(tournament.id));
  }

  return (
    <div className="grid gap-5">
      {error ? (
        <p className={`${adminCardShellClass} px-4 py-3.5 text-[14px] text-[#9a2b2b]`} role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className={`${adminCardShellClass} px-4 py-3.5 text-[14px] text-muted`}>{notice}</p>
      ) : null}
      {!progress.complete ? (
        <p className={`${adminCardShellClass} px-4 py-3.5 text-[14px] text-muted`}>
          {leagueSchedule
            ? "Die Ligaphase ist noch nicht vollständig abgeschlossen. Die Vorschau ist vorläufig und kein Endergebnis."
            : "Die Gruppenphase ist noch nicht vollständig abgeschlossen."}
        </p>
      ) : null}

      <AdminCard title="KO-Format">
        <form
          className="grid gap-4"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            if (!progress.complete) {
              if (leagueSchedule) {
                setError(
                  "Die Ligaphase ist noch nicht abgeschlossen. Eine vorläufige Tabelle wird nicht als K.-o.-Ergebnis übernommen.",
                );
                return;
              }
              setForceOpen(true);
              return;
            }
            if (knockout.length > 0) {
              setReplaceOpen(true);
              return;
            }
            void generate(false);
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field id="ko-format" label="Format">
              <SelectInput
                id="ko-format"
                value={String(activeFormat)}
                disabled={Boolean(leagueSchedule)}
                onChange={(event) => setFormat(Number(event.target.value) as KnockoutFormat)}
              >
                <option value="4">4 Teams · Halbfinale</option>
                <option value="8">8 Teams · Viertelfinale</option>
              </SelectInput>
            </Field>
            <Field id="ko-start" label="KO-Start" optional>
              <TextInput
                id="ko-start"
                type="datetime-local"
                value={startAt}
                onChange={(event) => setStartAt(event.target.value)}
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-[14px] text-ink">
            <input
              type="checkbox"
              checked={includeThirdPlace}
              onChange={(event) => setIncludeThirdPlace(event.target.checked)}
            />
            Spiel um Platz 3
          </label>
          {activeFormat === 8 ? (
            <>
              <label className="flex items-center gap-2 text-[14px] text-ink">
                <input
                  type="checkbox"
                  checked={includePlacement5}
                  onChange={(event) => setIncludePlacement5(event.target.checked)}
                />
                Platz 5/6
              </label>
              <label className="flex items-center gap-2 text-[14px] text-ink">
                <input
                  type="checkbox"
                  checked={includePlacement7}
                  onChange={(event) => setIncludePlacement7(event.target.checked)}
                />
                Platz 7/8
              </label>
            </>
          ) : null}

          <KnockoutQualificationPreviewPanel
            groups={groups}
            teamLabels={teamLabels}
            knockoutExists={knockout.length > 0}
            preview={qualificationPreview}
            seedLabelByParticipantId={seedLabelByParticipantId}
            isLeague={Boolean(leagueSchedule)}
            provisionalLeague={Boolean(leagueSchedule) && !qualificationPreview.progress.complete}
            placeholderBracket={buildKnockoutPlaceholderBracket(previewOptions).matches}
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-11 w-fit items-center bg-navy px-4 text-[12px] font-semibold tracking-[0.08em] text-white uppercase disabled:opacity-60"
            >
              KO-Runde erzeugen
            </button>
            {leagueSchedule ? (
              <>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void savePlan()}
                  className="inline-flex h-11 w-fit items-center border border-navy bg-white px-4 text-[12px] font-semibold tracking-[0.08em] text-navy uppercase hover:bg-surface disabled:opacity-60"
                >
                  Endrunde vorab planen &amp; speichern
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void fillQualifiers()}
                  className="inline-flex h-11 w-fit items-center border border-line bg-white px-4 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase hover:bg-surface disabled:opacity-60"
                >
                  Qualifizierte einsetzen
                </button>
              </>
            ) : null}
          </div>
          {leagueSchedule ? (
            <p className="text-[12px] leading-relaxed text-muted">
              „Endrunde vorab planen“ speichert die vollständige Endrunde mit Platzhaltern, Zeiten
              und Spielfeldern – auch vor dem ersten Ligaspiel. Nach Abschluss der Ligaphase werden
              die qualifizierten Mannschaften automatisch eingesetzt; die geplanten Zeiten bleiben
              erhalten.
            </p>
          ) : null}
        </form>
      </AdminCard>

      {knockout.length > 0 ? (
        <div className="grid gap-5">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={() => setClearOpen(true)}
              className={adminDestructiveButtonClass}
            >
              {clearPending ? "Wird gelöscht…" : "KO-System löschen"}
            </button>
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            {bracketColumns.map((rounds) => {
              const columnMatches = rounds.flatMap((round) => matchesByRound.get(round) ?? []);
              if (columnMatches.length === 0) {
                return null;
              }

              return (
                <div key={rounds.join("-")} className="grid gap-5">
                  {rounds.map((round) => {
                    const roundMatches = matchesByRound.get(round);
                    if (!roundMatches) {
                      return null;
                    }

                    return (
                      <section key={round} className={`${adminCardShellClass} p-4 sm:p-5`}>
                        <h2 className={adminSectionTitleClass}>
                          {knockoutRoundLabel[round]}
                        </h2>
                        <div className="mt-4 grid gap-4">
                          {roundMatches.map((match) => (
                            <KnockoutMatchCard
                              key={match.id}
                              match={match}
                              fields={fields}
                              participants={participants}
                              teamLabels={teamLabels}
                              pending={pending}
                              onSaveMatch={(payload, confirmCompletedChange) =>
                                run(() =>
                                  saveKnockoutMatchAction(tournament.id, {
                                    ...payload,
                                    matchId: match.id,
                                    confirmCompletedChange,
                                  }),
                                )
                              }
                              onSaveResult={(payload) =>
                                run(() => saveKnockoutResultAction(tournament.id, match.id, payload))
                              }
                            />
                          ))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              );
            })}
          </div>
          {placementRounds.some((round) => matchesByRound.has(round)) ? (
            <div className="grid gap-5 lg:grid-cols-2">
              {placementRounds.map((round) => {
                const roundMatches = matchesByRound.get(round);
                if (!roundMatches) {
                  return null;
                }

                return (
                  <section key={round} className={`${adminCardShellClass} p-4 sm:p-5`}>
                    <h2 className={adminSectionTitleClass}>
                      {knockoutRoundLabel[round]}
                    </h2>
                    <div className="mt-4 grid gap-4">
                      {roundMatches.map((match) => (
                        <KnockoutMatchCard
                          key={match.id}
                          match={match}
                          fields={fields}
                          participants={participants}
                          teamLabels={teamLabels}
                          pending={pending}
                          onSaveMatch={(payload, confirmCompletedChange) =>
                            run(() =>
                              saveKnockoutMatchAction(tournament.id, {
                                ...payload,
                                matchId: match.id,
                                confirmCompletedChange,
                              }),
                            )
                          }
                          onSaveResult={(payload) =>
                            run(() => saveKnockoutResultAction(tournament.id, match.id, payload))
                          }
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : (
        <AdminEmpty>Noch keine KO-Spiele vorhanden.</AdminEmpty>
      )}

      {placements.length > 0 ? (
        <AdminCard title="Abschlussplatzierung">
          <ol className="grid gap-2">
            {placements.map((row) => (
              <li key={`${row.place}-${row.applicationId}`} className="text-[15px] text-ink">
                {row.place}. {teamLabel(teamLabels, row.applicationId)}
              </li>
            ))}
          </ol>
        </AdminCard>
      ) : null}

      {finalReady && tournament.status !== "completed" ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => setCompleteOpen(true)}
          className="inline-flex h-11 w-fit items-center bg-brand-yellow px-4 text-[12px] font-semibold tracking-[0.08em] text-navy uppercase disabled:opacity-60"
        >
          Turnier abschließen
        </button>
      ) : null}

      <ConfirmModal
        open={forceOpen}
        title={
          leagueSchedule
            ? "Die Ligaphase ist noch nicht vollständig abgeschlossen. K.-o.-Runde trotzdem erzeugen?"
            : "Die Gruppenphase ist noch nicht vollständig abgeschlossen. KO-Runde trotzdem erzeugen?"
        }
        confirmLabel="Trotzdem erzeugen"
        onCancel={() => setForceOpen(false)}
        onConfirm={() => {
          setForceOpen(false);
          if (knockout.length > 0) {
            setReplaceOpen(true);
            return;
          }
          void generate(true);
        }}
      />
      <ConfirmModal
        open={replaceOpen}
        title="Bestehende KO-Spiele werden ersetzt. Fortfahren?"
        confirmLabel="Ersetzen"
        onCancel={() => setReplaceOpen(false)}
        onConfirm={() => {
          setReplaceOpen(false);
          void generate(!progress.complete);
        }}
      />
      <ConfirmModal
        open={completeOpen}
        title="Turnier wirklich abschließen?"
        confirmLabel="Abschließen"
        onCancel={() => setCompleteOpen(false)}
        onConfirm={() => {
          setCompleteOpen(false);
          void run(() => completeTournamentAction(tournament.id));
        }}
      />
      <ConfirmModal
        open={clearOpen}
        title="KO-System vollständig löschen?"
        confirmLabel="KO-System löschen"
        cancelLabel="Abbrechen"
        onCancel={() => setClearOpen(false)}
        onConfirm={() => {
          setClearOpen(false);
          void (async () => {
            setClearPending(true);
            await run(() => deleteTournamentKnockoutAction(tournament.id));
            setClearPending(false);
          })();
        }}
      >
        <div className="grid gap-3 text-[14px] leading-6 text-muted">
          <p>
            Das gesamte KO-System dieses Turniers wird gelöscht. Dabei werden alle
            KO-Spiele, Ergebnisse und Platzierungen entfernt.
          </p>
          <p>
            {leagueSchedule ? "Die Ligaphase" : "Die Gruppenphase"} und der normale Spielplan
            bleiben unverändert.
          </p>
          <p>Dieser Vorgang kann nicht rückgängig gemacht werden.</p>
        </div>
      </ConfirmModal>
    </div>
  );
}

function KnockoutQualificationPreviewPanel({
  groups,
  teamLabels,
  knockoutExists,
  preview,
  seedLabelByParticipantId,
  isLeague = false,
  provisionalLeague = false,
  placeholderBracket = [],
}: {
  groups: TournamentGroupRecord[];
  teamLabels: Record<string, string>;
  knockoutExists: boolean;
  preview: ReturnType<typeof buildKnockoutQualificationPreview>;
  seedLabelByParticipantId: Record<string, string>;
  isLeague?: boolean;
  provisionalLeague?: boolean;
  placeholderBracket?: ReturnType<typeof buildKnockoutPlaceholderBracket>["matches"];
}) {
  const groupNameById = Object.fromEntries(groups.map((group) => [group.id, group.name]));

  return (
    <section
      className="grid gap-4 border border-line bg-surface/40 px-4 py-4"
      aria-labelledby="ko-qualification-preview-title"
    >
      <div className="grid gap-1.5">
        <h3
          id="ko-qualification-preview-title"
          className="text-[12px] font-semibold tracking-[0.08em] text-ink uppercase"
        >
          Qualifikationsvorschau
        </h3>
        <p className="text-[13px] leading-relaxed text-muted">
          {isLeague
            ? "Unverbindliche Vorschau aus der aktuellen Ligatabelle (Gesamttabelle). Die Erzeugung der K.-o.-Runde bleibt serverseitig maßgeblich."
            : "Unverbindliche Vorschau aus der aktuellen Gruppentabelle. Die Erzeugung der K.-o.-Runde bleibt serverseitig maßgeblich."}
        </p>
      </div>

      {!preview.progress.complete ? (
        <div
          className="border border-brand-yellow/50 bg-brand-yellow/10 px-3.5 py-3"
          role="status"
        >
          <p className="text-[13px] font-semibold text-ink">Vorläufige Vorschau</p>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            {provisionalLeague
              ? "Die Ligaphase ist noch nicht vollständig abgeschlossen. Platzierungen und K.-o.-Paarungen sind vorläufig und kein Endergebnis."
              : "Die Gruppenphase ist noch nicht vollständig abgeschlossen. Platzierungen und K.-o.-Paarungen können sich noch ändern."}
          </p>
        </div>
      ) : null}

      {knockoutExists ? (
        <div className="border border-line bg-white px-3.5 py-3" role="status">
          <p className="text-[13px] leading-relaxed text-ink">
            Eine K.-o.-Phase ist bereits vorhanden. Beim erneuten Erzeugen wird die bestehende
            K.-o.-Phase ersetzt.
          </p>
        </div>
      ) : null}

      {groups.length === 0 ? (
        <p className="text-[14px] text-muted">Noch keine Gruppen vorhanden.</p>
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-3">
            <h4 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              {isLeague ? "Ligatabelle (Gesamttabelle)" : "Aktuelle Gruppentabellen"}
            </h4>
            <div className={`grid gap-3 ${isLeague ? "" : "lg:grid-cols-2"}`}>
              {groups.map((group) => {
                const standings = preview.standingsByGroupId[group.id] ?? [];
                return (
                  <div key={group.id} className="border border-line bg-white p-3">
                    {isLeague ? null : (
                      <p className="text-[13px] font-semibold text-ink">{group.name}</p>
                    )}
                    {standings.length === 0 ? (
                      <p className="mt-2 text-[13px] text-muted">Noch keine Teams in dieser Gruppe.</p>
                    ) : (
                      <PreviewStandingsTable standings={standings} teamLabels={teamLabels} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3">
            <h4 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              {provisionalLeague ? "Vorläufige Platzierungen" : "Qualifizierte Teams"}
            </h4>
            {preview.qualifiers.length === 0 ? (
              <p className="text-[14px] text-muted">Noch keine Qualifikationsplätze ableitbar.</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {preview.qualifiers.map((qualifier) => {
                  const group = groups[qualifier.groupIndex];
                  return (
                    <li
                      key={`${qualifier.seedLabel}-${qualifier.applicationId}`}
                      className="border border-line bg-white px-3 py-2.5"
                    >
                      <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                        {qualifier.seedLabel} · Rang {qualifier.rank}
                        {!isLeague && group ? ` · ${groupNameById[group.id] ?? group.name}` : ""}
                      </p>
                      <p className="mt-1 text-[14px] text-ink break-words">
                        {teamLabel(teamLabels, qualifier.applicationId, "Team")}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {placeholderBracket.length > 0 ? (
            <div className="grid gap-3">
              <h4 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                Geplante Endrunde (Platzhalter)
              </h4>
              <p className="text-[12px] leading-relaxed text-muted">
                Die vollständige Endrunde steht schon vor Turnierbeginn fest. Die tatsächlichen
                Mannschaften werden nach Abschluss der {isLeague ? "Ligaphase" : "Gruppenphase"} in
                diese Platzhalter eingesetzt.
              </p>
              <ul className="grid gap-1.5">
                {placeholderBracket.map((slot) => (
                  <li key={slot.key} className="border border-line bg-white px-3 py-2 text-[13px]">
                    <span className="text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">
                      {slot.roundLabel}
                    </span>
                    <span className="mt-0.5 block text-ink">
                      {slot.homeLabel} <span className="text-muted">gegen</span> {slot.awayLabel}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="grid gap-3">
            <h4 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              Erste K.-o.-Runde
            </h4>
            {preview.plan.error ? (
              <p className="text-[14px] text-[#9a2b2b]" role="status">
                {preview.plan.error}
              </p>
            ) : preview.firstRoundMatches.length === 0 ? (
              <p className="text-[14px] text-muted">
                Für die aktuelle Konfiguration liegen noch keine ersten K.-o.-Paarungen vor.
              </p>
            ) : (
              <ul className="grid gap-2">
                {preview.firstRoundMatches.map((match) => {
                  const homeSeed = match.homeId
                    ? seedLabelByParticipantId[match.homeId]
                    : null;
                  const awaySeed = match.awayId
                    ? seedLabelByParticipantId[match.awayId]
                    : null;
                  return (
                    <li
                      key={match.key}
                      className="grid gap-2 border border-line bg-white px-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center"
                    >
                      <div>
                        <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                          {homeSeed ?? "—"}
                        </p>
                        <p className="mt-1 text-[14px] text-ink break-words">
                          {teamLabel(teamLabels, match.homeId, "steht noch nicht fest")}
                        </p>
                      </div>
                      <p className="text-[12px] font-semibold tracking-[0.08em] text-muted uppercase sm:text-center">
                        vs.
                      </p>
                      <div className="sm:text-right">
                        <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
                          {awaySeed ?? "—"}
                        </p>
                        <p className="mt-1 text-[14px] text-ink break-words">
                          {teamLabel(teamLabels, match.awayId, "steht noch nicht fest")}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function PreviewStandingsTable({
  standings,
  teamLabels,
}: {
  standings: StandingRow[];
  teamLabels: Record<string, string>;
}) {
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="min-w-full text-left text-[13px] text-ink">
        <thead>
          <tr className="text-[10px] font-semibold tracking-[0.1em] text-muted uppercase">
            <th className="pb-2 pr-3">Pl</th>
            <th className="pb-2 pr-3">Team</th>
            <th className="pb-2 pr-3">Sp</th>
            <th className="pb-2 pr-3">Diff</th>
            <th className="pb-2">Pkt</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((row) => {
            const qualifying = row.rank === 1 || row.rank === 2;
            return (
              <tr
                key={row.applicationId}
                className={`border-t border-line ${qualifying ? "bg-brand-yellow/10" : ""}`}
              >
                <td className="py-2 pr-3">
                  <span className="font-semibold">{row.rank}</span>
                  {qualifying ? (
                    <span className="ml-1 text-[10px] font-semibold tracking-[0.06em] text-muted uppercase">
                      Q
                    </span>
                  ) : null}
                </td>
                <td className="py-2 pr-3 break-words">
                  {teamLabel(teamLabels, row.applicationId, "Team")}
                </td>
                <td className="py-2 pr-3">{row.played}</td>
                <td className="py-2 pr-3">
                  {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                  <span className="ml-1 text-muted">({formatGoals(row.goalsFor, row.goalsAgainst)})</span>
                </td>
                <td className="py-2 font-semibold">{row.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function KnockoutMatchCard({
  match,
  fields,
  participants,
  teamLabels,
  pending,
  onSaveMatch,
  onSaveResult,
}: {
  match: TournamentMatchRecord;
  fields: TournamentFieldRecord[];
  participants: TournamentParticipant[];
  teamLabels: Record<string, string>;
  pending: boolean;
  onSaveMatch: (
    payload: {
      homeApplicationId: string;
      awayApplicationId: string;
      fieldId: string;
      scheduledAt: string;
      durationMinutes: string;
    },
    confirmCompletedChange: boolean,
  ) => Promise<boolean>;
  onSaveResult: (payload: {
    homeScore: string;
    awayScore: string;
    decidedBy: DecidedBy;
    homePenalties: string;
    awayPenalties: string;
  }) => Promise<boolean>;
}) {
  const [homeId, setHomeId] = useState(matchSideParticipantId(match, "home") ?? "");
  const [awayId, setAwayId] = useState(matchSideParticipantId(match, "away") ?? "");
  const [fieldId, setFieldId] = useState(match.fieldId ?? fields[0]?.id ?? "");
  const [scheduledAt, setScheduledAt] = useState(isoToDatetimeLocal(match.scheduledAt));
  const [duration, setDuration] = useState(String(match.durationMinutes));
  const [homeScore, setHomeScore] = useState(match.homeScore == null ? "" : String(match.homeScore));
  const [awayScore, setAwayScore] = useState(match.awayScore == null ? "" : String(match.awayScore));
  const [decidedBy, setDecidedBy] = useState<DecidedBy>(match.decidedBy);
  const [homePenalties, setHomePenalties] = useState(
    match.homePenalties == null ? "" : String(match.homePenalties),
  );
  const [awayPenalties, setAwayPenalties] = useState(
    match.awayPenalties == null ? "" : String(match.awayPenalties),
  );
  const [confirmChange, setConfirmChange] = useState(false);
  const outcome = resolveKnockoutOutcome(match);
  const hasResult = match.status === "completed" || match.homeScore != null;
  const homeLabel = teamLabel(teamLabels, matchSideParticipantId(match, "home"));
  const awayLabel = teamLabel(teamLabels, matchSideParticipantId(match, "away"));
  const winnerLabel = outcome.winnerId
    ? teamLabel(teamLabels, outcome.winnerId)
    : null;
  const selectableParticipants = participants.flatMap((participant) => {
    const id = scheduleParticipantId(participant);
    if (!id) {
      return [];
    }
    return [{ id, label: teamLabels[id] ?? participant.displayName }];
  });

  return (
    <article className="border border-line p-4">
      <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
        {fields.find((field) => field.id === match.fieldId)?.name ?? "Feld"} · {formatBerlinClock(match.scheduledAt)}
      </p>
      <p className="mt-2 font-display text-lg font-bold tracking-wide text-ink uppercase">
        {homeLabel} vs {awayLabel}
      </p>
      {match.status === "completed" && match.homeScore != null && match.awayScore != null ? (
        <p className="mt-1 text-[15px] text-ink">
          {match.homeScore}:{match.awayScore}
          {match.decidedBy === "penalties"
            ? ` · n.E. ${match.homePenalties ?? 0}:${match.awayPenalties ?? 0}`
            : ""}
          {winnerLabel ? ` · Sieger ${winnerLabel}` : ""}
        </p>
      ) : (
        <p className="mt-1 text-[13px] text-muted">Ergebnis folgt</p>
      )}

      <form
        className="mt-4 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (hasResult) {
            setConfirmChange(true);
            return;
          }
          void onSaveMatch(
            {
              homeApplicationId: homeId,
              awayApplicationId: awayId,
              fieldId,
              scheduledAt,
              durationMinutes: duration,
            },
            false,
          );
        }}
      >
        <SelectInput value={homeId} onChange={(event) => setHomeId(event.target.value)} aria-label="Heimteam">
          <option value="">steht noch nicht fest</option>
          {selectableParticipants.map((participant) => (
            <option key={participant.id} value={participant.id}>
              {participant.label}
            </option>
          ))}
        </SelectInput>
        <SelectInput value={awayId} onChange={(event) => setAwayId(event.target.value)} aria-label="Auswärtsteam">
          <option value="">steht noch nicht fest</option>
          {selectableParticipants.map((participant) => (
            <option key={participant.id} value={participant.id}>
              {participant.label}
            </option>
          ))}
        </SelectInput>
        <SelectInput value={fieldId} onChange={(event) => setFieldId(event.target.value)} aria-label="Spielfeld">
          {fields.map((field) => (
            <option key={field.id} value={field.id}>
              {field.name}
            </option>
          ))}
        </SelectInput>
        <TextInput
          type="datetime-local"
          value={scheduledAt}
          onChange={(event) => setScheduledAt(event.target.value)}
          aria-label="Uhrzeit"
        />
        <TextInput
          value={duration}
          onChange={(event) => setDuration(event.target.value)}
          aria-label="Spielzeit"
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center border border-line px-3 text-[11px] font-semibold tracking-[0.08em] text-ink uppercase disabled:opacity-60"
        >
          Paarung speichern
        </button>
      </form>

      <form
        className="mt-4 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void onSaveResult({
            homeScore,
            awayScore,
            decidedBy,
            homePenalties,
            awayPenalties,
          });
        }}
      >
        <div className="flex items-center gap-2">
          <TextInput
            inputMode="numeric"
            value={homeScore}
            onChange={(event) => setHomeScore(event.target.value)}
            aria-label="Heimtore"
            className="w-16"
          />
          <span>:</span>
          <TextInput
            inputMode="numeric"
            value={awayScore}
            onChange={(event) => setAwayScore(event.target.value)}
            aria-label="Gasttore"
            className="w-16"
          />
        </div>
        <SelectInput
          value={decidedBy}
          onChange={(event) => setDecidedBy(event.target.value as DecidedBy)}
          aria-label="Entscheidung"
        >
          <option value="regular">Reguläre Spielzeit</option>
          <option value="penalties">Elfmeterschießen</option>
        </SelectInput>
        {decidedBy === "penalties" ? (
          <div className="flex items-center gap-2">
            <TextInput
              inputMode="numeric"
              value={homePenalties}
              onChange={(event) => setHomePenalties(event.target.value)}
              aria-label="Heim-Elfmeter"
              className="w-16"
            />
            <span>n.E.</span>
            <TextInput
              inputMode="numeric"
              value={awayPenalties}
              onChange={(event) => setAwayPenalties(event.target.value)}
              aria-label="Gast-Elfmeter"
              className="w-16"
            />
          </div>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center bg-brand-yellow px-3 text-[11px] font-semibold tracking-[0.08em] text-navy uppercase disabled:opacity-60"
        >
          Ergebnis speichern
        </button>
      </form>

      <ConfirmModal
        open={confirmChange}
        title="Bestehende Ergebnisse oder Folgepaarungen können dadurch zurückgesetzt werden."
        confirmLabel="Trotzdem ändern"
        onCancel={() => setConfirmChange(false)}
        onConfirm={() => {
          setConfirmChange(false);
          void onSaveMatch(
            {
              homeApplicationId: homeId,
              awayApplicationId: awayId,
              fieldId,
              scheduledAt,
              durationMinutes: duration,
            },
            true,
          );
        }}
      />
    </article>
  );
}
