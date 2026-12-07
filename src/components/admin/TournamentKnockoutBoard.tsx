"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ConfirmModal } from "@/components/admin/ConfirmModal";
import { TOURNAMENT_COMPLETED_EDIT_LOCK_REASON } from "@/lib/schedule/tournament-edit-lock";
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
  resolveKnockoutOutcome,
  type KnockoutFormat,
  type KnockoutOptions,
} from "@/lib/schedule/knockout";
import { buildLeagueQualificationPreview } from "@/lib/schedule/league-knockout-preview";
import { buildKnockoutQualificationPreview } from "@/lib/schedule/knockout-preview";
import { buildKnockoutPlaceholderBracket } from "@/lib/schedule/knockout-placeholders";
import {
  buildKnockoutBracketView,
  chronologicalBracketRounds,
  type BracketMatch,
} from "@/lib/schedule/knockout-bracket-view";
import { bracketViewToRoundViews } from "@/lib/live/knockout-round-views";
import { assignTournamentGameNumbers } from "@/lib/schedule/game-numbers";
import { TournamentKnockoutRounds } from "@/components/tournaments/TournamentKnockoutRounds";
import { KnockoutBracket } from "@/components/tournaments/KnockoutBracket";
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

// §F: the knockout cockpit has three clear views.
type CockpitView = "planung" | "baum" | "ergebnisse";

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
  // R7 Phase D: a completed tournament is read-only until reopened. The server
  // actions enforce this authoritatively; this banner states it in the cockpit.
  const tournamentCompleted = tournament.status === "completed";
  const defaultFormat: KnockoutFormat = leagueSchedule?.knockoutCutoff ?? (groups.length >= 4 ? 8 : 4);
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
  // Ordered Endrunde field selection (default: all tournament fields).
  const [selectedFieldIds, setSelectedFieldIds] = useState<string[]>(() =>
    fields.map((field) => field.id),
  );
  // §F: the cockpit has three clear views instead of one long form page.
  const [view, setView] = useState<CockpitView>("planung");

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

  // §F/§I: the admin cockpit derives its bracket from the SAME shared core the
  // public page, live view and PDF use. One calculation, one set of labels.
  const fieldNameById = new Map(fields.map((field) => [field.id, field.name]));
  const resolveAdminTeam = (participantId: string) => ({
    label: teamLabel(teamLabels, participantId),
    logoUrl: null,
    clubName: null,
  });
  const bracketView = buildKnockoutBracketView({
    matches,
    resolveTeam: resolveAdminTeam,
    fieldName: (fieldId) => fieldNameById.get(fieldId) ?? null,
  });
  const bracketRoundViews = bracketViewToRoundViews(bracketView, resolveAdminTeam);
  // P1: tournament-wide game numbers shared with the public page and the PDF
  // (league 1..N, end round continues the sequence).
  const knockoutNumberById = assignTournamentGameNumbers(matches);
  const bracketMatchById = new Map(
    bracketView.rounds.flatMap((round) => round.matches.map((match) => [match.id, match])),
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
    if (selectedFieldIds.length === 0) {
      setError("Bitte mindestens ein Spielfeld für die Endrunde auswählen.");
      return;
    }
    await run(() =>
      generateKnockoutAction(tournament.id, {
        format: activeFormat,
        includeThirdPlace,
        includePlacement5,
        includePlacement7,
        forceIncomplete,
        startAt,
        fieldIds: selectedFieldIds,
      }),
    );
  }

  // CL Release 6.1 §E: plan + persist the full placeholder bracket before any
  // league game, and insert the qualified teams once the league is complete.
  async function savePlan() {
    if (selectedFieldIds.length === 0) {
      setError("Bitte mindestens ein Spielfeld für die Endrunde auswählen.");
      return;
    }
    await run(() =>
      saveChampionsLeagueKnockoutPlanAction(tournament.id, {
        includeThirdPlace,
        includePlacement5,
        includePlacement7,
        startAt,
        fieldIds: selectedFieldIds,
      }),
    );
  }

  async function fillQualifiers() {
    await run(() => fillChampionsLeagueKnockoutQualifiersAction(tournament.id));
  }

  const planConfigForm = (
    <AdminCard title="Planung">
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
          <Field id="ko-format" label="Endrundenformat">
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
          <Field id="ko-start" label="Startzeit" optional>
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

        <fieldset className="grid gap-2">
          <legend className="text-[12px] font-semibold tracking-[0.08em] text-ink uppercase">
            Endrunden-Spielfelder
          </legend>
          <p className="text-[13px] leading-relaxed text-muted">
            Nur die ausgewählten Felder werden für die Endrunde geplant. Reihenfolge = Priorität
            (1. Feld: Halbfinale 1 / Finale, 2. Feld: Halbfinale 2 / Spiel um Platz 3).
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {fields.map((field) => {
              const checked = selectedFieldIds.includes(field.id);
              return (
                <label key={field.id} className="flex items-center gap-2 text-[14px] text-ink">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) => {
                      setSelectedFieldIds((current) => {
                        if (event.target.checked) {
                          if (current.includes(field.id)) return current;
                          // Preserve tournament field sort order when re-adding.
                          const next = new Set([...current, field.id]);
                          return fields.filter((entry) => next.has(entry.id)).map((entry) => entry.id);
                        }
                        return current.filter((id) => id !== field.id);
                      });
                    }}
                  />
                  {field.name}
                </label>
              );
            })}
          </div>
          {fields.length === 0 ? (
            <p className="text-[13px] text-[#9b1c1c]">Keine Spielfelder angelegt.</p>
          ) : null}
        </fieldset>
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

        {/* §F/P1: qualification details are collapsible so the planning page
            stays compact (no permanently expanded preview). */}
        <details className="group rounded-[8px] border border-line bg-white">
          <summary className="cursor-pointer list-none px-3.5 py-2.5 text-[12px] font-semibold tracking-[0.08em] text-ink uppercase">
            Qualifikationsdetails anzeigen
          </summary>
          <div className="border-t border-line p-3">
            <KnockoutQualificationPreviewPanel
              groups={groups}
              teamLabels={teamLabels}
              knockoutExists={knockout.length > 0}
              preview={qualificationPreview}
              seedLabelByParticipantId={seedLabelByParticipantId}
              isLeague={Boolean(leagueSchedule)}
              knockoutCutoff={activeFormat}
              provisionalLeague={Boolean(leagueSchedule) && !qualificationPreview.progress.complete}
              placeholderBracket={buildKnockoutPlaceholderBracket(previewOptions).matches}
            />
          </div>
        </details>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-11 w-fit items-center bg-navy px-4 text-[12px] font-semibold tracking-[0.08em] text-white uppercase disabled:opacity-60"
          >
            Endrunde erzeugen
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
  );

  const sortedKnockout = [...knockout].sort(
    (a, b) => (knockoutNumberById.get(a.id) ?? 0) - (knockoutNumberById.get(b.id) ?? 0),
  );
  // §F/P1: a compact planning summary — count, start, end, fields.
  const knockoutKickoffs = knockout
    .map((match) => (match.scheduledAt ? new Date(match.scheduledAt).getTime() : null))
    .filter((value): value is number => value != null);
  const knockoutStart = knockoutKickoffs.length ? Math.min(...knockoutKickoffs) : null;
  const knockoutEndMs = knockout.reduce<number | null>((latest, match) => {
    if (!match.scheduledAt) return latest;
    const end = new Date(match.scheduledAt).getTime() + match.durationMinutes * 60_000;
    return latest == null || end > latest ? end : latest;
  }, null);
  const knockoutFieldCount = new Set(knockout.map((match) => match.fieldId).filter(Boolean)).size;
  const clock = (ms: number | null) =>
    ms == null ? "—" : formatBerlinClock(new Date(ms).toISOString());

  return (
    <div className="grid gap-5">
      {tournamentCompleted ? (
        <div
          className={`${adminCardShellClass} border-brand-yellow/50 bg-brand-yellow/10 px-4 py-3.5`}
          role="status"
          aria-live="polite"
        >
          <p className="text-[14px] font-semibold text-ink">{TOURNAMENT_COMPLETED_EDIT_LOCK_REASON}</p>
        </div>
      ) : null}
      {error ? (
        <p className={`${adminCardShellClass} px-4 py-3.5 text-[14px] text-[#9a2b2b]`} role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className={`${adminCardShellClass} px-4 py-3.5 text-[14px] text-muted`}>{notice}</p>
      ) : null}

      <nav className="flex flex-wrap gap-2" aria-label="K.-o.-Cockpit">
        {([
          ["planung", "Planung"],
          ["baum", "Turnierbaum"],
          ["ergebnisse", "Ergebnisse"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            aria-current={view === key ? "page" : undefined}
            className={
              view === key
                ? "inline-flex h-9 items-center rounded-lg border border-brand-yellow bg-[#fff8e0] px-4 text-[12px] font-semibold tracking-[0.06em] text-navy uppercase"
                : "inline-flex h-9 items-center rounded-lg border border-line bg-white px-4 text-[12px] font-semibold tracking-[0.06em] text-ink uppercase hover:border-navy/20 hover:bg-surface"
            }
          >
            {label}
          </button>
        ))}
      </nav>

      {view === "planung" ? (
        <div className="grid gap-5">
          {!progress.complete ? (
            <p className={`${adminCardShellClass} px-4 py-3.5 text-[14px] text-muted`}>
              {leagueSchedule
                ? "Die Ligaphase ist noch nicht vollständig abgeschlossen. Die Vorschau ist vorläufig und kein Endergebnis."
                : "Die Gruppenphase ist noch nicht vollständig abgeschlossen."}
            </p>
          ) : null}

          {planConfigForm}

          {knockout.length > 0 ? (
            <AdminCard title="Spielübersicht">
              <dl className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ["Spiele", String(knockout.length)],
                  ["Beginn", clock(knockoutStart)],
                  ["Ende", clock(knockoutEndMs)],
                  ["Spielfelder", String(knockoutFieldCount || fields.length)],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-md border border-line bg-surface/50 px-3 py-2">
                    <dt className="text-[10px] font-semibold tracking-[0.08em] text-muted uppercase">{label}</dt>
                    <dd className="mt-0.5 font-display text-lg font-bold tabular-nums text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="grid gap-2">
                {sortedKnockout.map((match) => (
                  <KnockoutPlanRow
                    key={match.id}
                    match={match}
                    core={bracketMatchById.get(match.id) ?? null}
                    number={knockoutNumberById.get(match.id) ?? 0}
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
                  />
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setClearOpen(true)}
                  className={adminDestructiveButtonClass}
                >
                  {clearPending ? "Wird gelöscht…" : "KO-System löschen"}
                </button>
              </div>
            </AdminCard>
          ) : (
            <AdminEmpty>Noch keine KO-Spiele vorhanden.</AdminEmpty>
          )}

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
        </div>
      ) : null}

      {view === "baum" ? (
        knockout.length > 0 ? (
          <div className="grid gap-4">
            <p className="text-[13px] leading-6 text-muted">
              Platzhalter, Spielnummern, Uhrzeiten, Spielfelder, Ergebnisse und Sieger-/
              Verliererverbindungen. Auf schmalen Bildschirmen seitlich scrollbar.
            </p>
            <KnockoutBracket rounds={bracketView.rounds} numberById={knockoutNumberById} />
            {bracketRoundViews.placements.length > 0 ? (
              <TournamentKnockoutRounds heading="Abschlussplatzierung" rounds={[]} placements={bracketRoundViews.placements} />
            ) : null}
          </div>
        ) : (
          <AdminEmpty>Der Turnierbaum erscheint, sobald die Endrunde geplant ist.</AdminEmpty>
        )
      ) : null}

      {view === "ergebnisse" ? (
        knockout.length > 0 ? (
          <div className="grid gap-5">
            {chronologicalBracketRounds(bracketView.rounds).map((round) => (
              <section key={round.round} className={`${adminCardShellClass} p-4 sm:p-5`}>
                <h2 className={adminSectionTitleClass}>{round.label}</h2>
                <div className="mt-4 grid gap-3">
                  {round.matches.map((coreMatch) => (
                    <KnockoutResultCard
                      key={coreMatch.id}
                      match={coreMatch}
                      number={knockoutNumberById.get(coreMatch.id) ?? 0}
                      pending={pending}
                      onSaveResult={(payload) =>
                        run(() => saveKnockoutResultAction(tournament.id, coreMatch.id, payload))
                      }
                    />
                  ))}
                </div>
              </section>
            ))}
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
          </div>
        ) : (
          <AdminEmpty>Ergebnisse können eingetragen werden, sobald die Endrunde geplant ist.</AdminEmpty>
        )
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
  knockoutCutoff,
  provisionalLeague = false,
  placeholderBracket = [],
}: {
  groups: TournamentGroupRecord[];
  teamLabels: Record<string, string>;
  knockoutExists: boolean;
  preview: ReturnType<typeof buildKnockoutQualificationPreview>;
  seedLabelByParticipantId: Record<string, string>;
  isLeague?: boolean;
  knockoutCutoff: number;
  provisionalLeague?: boolean;
  placeholderBracket?: ReturnType<typeof buildKnockoutPlaceholderBracket>["matches"];
}) {
  const groupNameById = Object.fromEntries(groups.map((group) => [group.id, group.name]));

  // P0 §G: the single none/provisional/final state drives every mark in this
  // panel. NONE (no game played) marks nobody and shows only placeholders.
  const anyPlayed = Object.values(preview.standingsByGroupId).some((rows) =>
    rows.some((row) => row.played > 0),
  );
  const qualificationState: "none" | "provisional" | "final" = preview.progress.complete
    ? "final"
    : anyPlayed
      ? "provisional"
      : "none";
  const showMarks = qualificationState !== "none";
  // League: the top N of one table. Classic groups: the top two per group.
  const markLimit = isLeague ? knockoutCutoff : 2;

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

      {qualificationState === "none" ? (
        <div className="border border-line bg-white px-3.5 py-3" role="status">
          <p className="text-[13px] font-semibold text-ink">Noch keine Spiele absolviert</p>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            Die besten {markLimit} Mannschaften qualifizieren sich. Vor den ersten Ergebnissen
            steht die Endrunde nur mit Platzhaltern – es werden keine Platzierungen oder
            qualifizierten Mannschaften vorweggenommen.
          </p>
        </div>
      ) : qualificationState === "provisional" ? (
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
                      <PreviewStandingsTable
                        standings={standings}
                        teamLabels={teamLabels}
                        showMarks={showMarks}
                        markLimit={markLimit}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {showMarks ? (
          <div className="grid gap-3">
            <h4 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              {qualificationState === "final" ? "Qualifizierte Teams" : "Vorläufige Platzierungen"}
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
          ) : null}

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

          {showMarks ? (
          <div className="grid gap-3">
            <h4 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              Erste K.-o.-Runde {qualificationState === "final" ? "" : "(vorläufig)"}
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
          ) : null}
        </div>
      )}
    </section>
  );
}

function PreviewStandingsTable({
  standings,
  teamLabels,
  showMarks,
  markLimit,
}: {
  standings: StandingRow[];
  teamLabels: Record<string, string>;
  // P0 §G: only mark qualification places when a game has actually been played.
  showMarks: boolean;
  markLimit: number;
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
            const qualifying = showMarks && row.rank <= markLimit;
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

const KNOCKOUT_STATUS_LABEL: Record<string, string> = {
  scheduled: "Geplant",
  live: "Live",
  completed: "Beendet",
  cancelled: "Abgesagt",
};

// §F: a compact, collapsible planning row — the pairing/time/field edit is behind
// a toggle instead of a permanently expanded form.
function KnockoutPlanRow({
  match,
  core,
  number,
  fields,
  participants,
  teamLabels,
  pending,
  onSaveMatch,
}: {
  match: TournamentMatchRecord;
  core: BracketMatch | null;
  number: number;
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
}) {
  const [open, setOpen] = useState(false);
  const [homeId, setHomeId] = useState(matchSideParticipantId(match, "home") ?? "");
  const [awayId, setAwayId] = useState(matchSideParticipantId(match, "away") ?? "");
  const [fieldId, setFieldId] = useState(match.fieldId ?? fields[0]?.id ?? "");
  const [scheduledAt, setScheduledAt] = useState(isoToDatetimeLocal(match.scheduledAt));
  const [duration, setDuration] = useState(String(match.durationMinutes));
  const [confirmChange, setConfirmChange] = useState(false);
  const hasResult = match.status === "completed" || match.homeScore != null;
  const homeLabel = core?.home.label ?? teamLabel(teamLabels, matchSideParticipantId(match, "home"));
  const awayLabel = core?.away.label ?? teamLabel(teamLabels, matchSideParticipantId(match, "away"));
  const field = fields.find((entry) => entry.id === match.fieldId)?.name ?? "Feld";
  const selectableParticipants = participants.flatMap((participant) => {
    const id = scheduleParticipantId(participant);
    if (!id) {
      return [];
    }
    return [{ id, label: teamLabels[id] ?? participant.displayName }];
  });

  const submitPairing = (confirmCompletedChange: boolean) =>
    onSaveMatch(
      {
        homeApplicationId: homeId,
        awayApplicationId: awayId,
        fieldId,
        scheduledAt,
        durationMinutes: duration,
      },
      confirmCompletedChange,
    );

  return (
    <div className="border border-line">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left"
        aria-expanded={open}
      >
        <span className="min-w-0">
          <span className="block text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
            #{number} · {core ? `${core.roundLabel} ${core.indexInRound}` : "K.-o.-Spiel"} · {field} ·{" "}
            {formatBerlinClock(match.scheduledAt)}
          </span>
          <span className="mt-0.5 block truncate text-[14px] font-medium text-ink">
            {homeLabel} <span className="text-muted">vs</span> {awayLabel}
          </span>
        </span>
        <span className="shrink-0 text-[12px] font-semibold tracking-[0.06em] text-brand-blue uppercase">
          {open ? "Schließen" : "Bearbeiten"}
        </span>
      </button>
      {open ? (
        <form
          className="grid gap-3 border-t border-line p-3"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            if (hasResult) {
              setConfirmChange(true);
              return;
            }
            void submitPairing(false);
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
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
              {fields.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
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
              aria-label="Spielzeit (Minuten)"
            />
          </div>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-10 w-fit items-center border border-line px-3 text-[11px] font-semibold tracking-[0.08em] text-ink uppercase disabled:opacity-60"
          >
            Paarung speichern
          </button>
          <ConfirmModal
            open={confirmChange}
            title="Bestehende Ergebnisse oder Folgepaarungen können dadurch zurückgesetzt werden."
            confirmLabel="Trotzdem ändern"
            onCancel={() => setConfirmChange(false)}
            onConfirm={() => {
              setConfirmChange(false);
              void submitPairing(true);
            }}
          />
        </form>
      ) : null}
    </div>
  );
}

// §F: a compact result card. Result entry is disabled until both participants are
// known (the server guard in saveKnockoutResultAction enforces the same rule).
function KnockoutResultCard({
  match,
  number,
  pending,
  onSaveResult,
}: {
  match: BracketMatch;
  number: number;
  pending: boolean;
  onSaveResult: (payload: {
    homeScore: string;
    awayScore: string;
    decidedBy: DecidedBy;
    homePenalties: string;
    awayPenalties: string;
  }) => Promise<boolean>;
}) {
  const canEnter = match.home.kind === "team" && match.away.kind === "team";
  const [homeScore, setHomeScore] = useState(match.homeScore == null ? "" : String(match.homeScore));
  const [awayScore, setAwayScore] = useState(match.awayScore == null ? "" : String(match.awayScore));
  const [decidedBy, setDecidedBy] = useState<DecidedBy>(match.decidedBy ?? "regular");
  const [homePenalties, setHomePenalties] = useState(
    match.homePenalties == null ? "" : String(match.homePenalties),
  );
  const [awayPenalties, setAwayPenalties] = useState(
    match.awayPenalties == null ? "" : String(match.awayPenalties),
  );
  const completed = match.status === "completed" && match.homeScore != null && match.awayScore != null;

  return (
    <article className="border border-line p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
          #{number} · {match.roundLabel} {match.indexInRound} · {match.fieldName ?? "Feld"} ·{" "}
          {formatBerlinClock(match.kickoff)}
        </p>
        <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-muted uppercase">
          {KNOCKOUT_STATUS_LABEL[match.status] ?? "Geplant"}
        </span>
      </div>
      <p className="mt-2 text-[15px] font-semibold text-ink">
        {match.home.label} <span className="text-muted">vs</span> {match.away.label}
        {completed ? (
          <span className="ml-2 text-ink">
            · {match.homeScore}:{match.awayScore}
            {match.decidedBy === "penalties"
              ? ` n.E. ${match.homePenalties ?? 0}:${match.awayPenalties ?? 0}`
              : ""}
          </span>
        ) : null}
      </p>
      {canEnter ? (
        <form
          className="mt-3 flex flex-wrap items-center gap-2"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            void onSaveResult({ homeScore, awayScore, decidedBy, homePenalties, awayPenalties });
          }}
        >
          <TextInput
            inputMode="numeric"
            value={homeScore}
            onChange={(event) => setHomeScore(event.target.value)}
            aria-label="Heimtore"
            className="w-14"
          />
          <span aria-hidden="true">:</span>
          <TextInput
            inputMode="numeric"
            value={awayScore}
            onChange={(event) => setAwayScore(event.target.value)}
            aria-label="Gasttore"
            className="w-14"
          />
          <SelectInput
            value={decidedBy}
            onChange={(event) => setDecidedBy(event.target.value as DecidedBy)}
            aria-label="Entscheidung"
          >
            <option value="regular">Reguläre Spielzeit</option>
            <option value="penalties">Elfmeterschießen</option>
          </SelectInput>
          {decidedBy === "penalties" ? (
            <span className="inline-flex items-center gap-2">
              <TextInput
                inputMode="numeric"
                value={homePenalties}
                onChange={(event) => setHomePenalties(event.target.value)}
                aria-label="Heim-Elfmeter"
                className="w-14"
              />
              <span aria-hidden="true">n.E.</span>
              <TextInput
                inputMode="numeric"
                value={awayPenalties}
                onChange={(event) => setAwayPenalties(event.target.value)}
                aria-label="Gast-Elfmeter"
                className="w-14"
              />
            </span>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-10 items-center bg-brand-yellow px-3 text-[11px] font-semibold tracking-[0.08em] text-navy uppercase disabled:opacity-60"
          >
            Speichern
          </button>
        </form>
      ) : (
        <p className="mt-3 text-[13px] text-muted">
          Teilnehmer stehen noch nicht fest – die Ergebniseingabe ist deaktiviert.
        </p>
      )}
    </article>
  );
}
