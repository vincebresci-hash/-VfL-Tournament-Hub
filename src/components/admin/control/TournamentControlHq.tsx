import { LiveAutoRefresh } from "@/components/live/LiveAutoRefresh";
import { ControlKnockoutPreparationPanel, type ControlKnockoutPreparationProps } from "@/components/admin/control/ControlKnockoutPreparationPanel";
import {
  controlHqDisplayStatus,
  type ControlHqDisplayStatus,
  type ControlHqFieldBoard,
  type ControlHqMatchRow,
  type ControlHqModel,
} from "@/lib/control/control-hq-model";

type TournamentControlHqProps = {
  model: ControlHqModel;
  realtimeEnabled: boolean;
  knockoutPreparation?: ControlKnockoutPreparationProps | null;
};

const DISPLAY_STATUS_TONE: Record<ControlHqDisplayStatus, string> = {
  running: "border-emerald-400 bg-emerald-50 text-emerald-950",
  planned: "border-sky-200 bg-sky-50 text-sky-950",
  paused: "border-amber-400 bg-amber-50 text-amber-950",
  finished: "border-line bg-surface text-muted",
  delayed: "border-orange-400 bg-orange-50 text-orange-950",
  cancelled: "border-line bg-white text-muted line-through",
};

const DISPLAY_STATUS_LABEL: Record<ControlHqDisplayStatus, string> = {
  running: "Läuft",
  planned: "Geplant",
  paused: "Pausiert",
  finished: "Beendet",
  delayed: "Verspätet",
  cancelled: "Abgesagt",
};

function fieldGridClass(fieldCount: number) {
  // Mobile always 1-col; tablet/desktop scale with field count.
  // 3 fields: 2-col from md, full 3-col from xl (avoids match-card squeeze on tablet).
  if (fieldCount <= 1) return "grid grid-cols-1 gap-4";
  if (fieldCount === 2) return "grid grid-cols-1 gap-4 md:grid-cols-2";
  if (fieldCount === 3) return "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3";
  return "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";
}

function phaseLabel(
  phase: ControlHqMatchRow["phase"],
  mode: ControlHqModel["mode"],
) {
  if (phase === "knockout") return "KO";
  if (mode === "champions-league") return "Ligaphase";
  return "Gruppe";
}

function MetricCard({
  label,
  value,
  emphasize = false,
}: {
  label: string;
  value: number | string;
  emphasize?: boolean;
}) {
  return (
    <div
      className={
        emphasize
          ? "border border-brand-yellow bg-[#fff8e0] px-4 py-3"
          : "border border-line bg-white px-4 py-3"
      }
    >
      <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
        {label}
      </p>
      <p className="mt-1 font-display text-2xl font-bold tracking-wide text-navy">
        {value}
      </p>
    </div>
  );
}

function TournamentProgressBar({
  completed,
  total,
  live,
}: {
  completed: number;
  total: number;
  live: number;
}) {
  const pct = total === 0 ? 0 : Math.min(100, Math.round((completed / total) * 100));
  return (
    <section
      className="border border-line bg-white px-4 py-3 sm:px-5"
      aria-label="Turnierfortschritt"
      data-control-progress="true"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
            Turnierfortschritt
          </p>
          <p className="mt-1 text-[14px] text-ink">
            <span className="font-semibold text-navy">{completed}</span> von{" "}
            <span className="font-semibold text-navy">{total}</span> Spielen beendet
            {live > 0 ? (
              <>
                {" "}
                · <span className="font-semibold text-emerald-800">{live} live</span>
              </>
            ) : null}
          </p>
        </div>
        <p className="font-display text-xl font-bold tracking-wide text-navy tabular-nums">
          {pct}&nbsp;%
        </p>
      </div>
      <div
        className="mt-3 h-2.5 w-full overflow-hidden border border-line bg-surface"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={`Fortschritt ${pct} Prozent`}
      >
        <div
          className="h-full bg-brand-yellow transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </section>
  );
}

function MatchLine({
  match,
  mode,
}: {
  match: ControlHqMatchRow;
  mode: ControlHqModel["mode"];
}) {
  const display = controlHqDisplayStatus(match);
  return (
    <li
      className={`flex min-w-0 flex-col gap-1 overflow-hidden border px-3 py-2 sm:flex-row sm:items-center sm:justify-between ${DISPLAY_STATUS_TONE[display]}`}
      data-match-status={display}
    >
      <div className="min-w-0 flex-1 overflow-hidden">
        <p className="truncate text-[14px] font-semibold text-ink" title={`${match.homeLabel} vs ${match.awayLabel}`}>
          <span className="inline-block max-w-[46%] truncate align-bottom">
            {match.homeLabel}
          </span>{" "}
          <span className="font-normal text-muted">vs</span>{" "}
          <span className="inline-block max-w-[46%] truncate align-bottom">
            {match.awayLabel}
          </span>
        </p>
        <p className="text-[12px] leading-5 text-muted break-words">
          {match.scheduledClock ?? "ohne Anstoß"} · {match.durationMinutes} Min ·{" "}
          {phaseLabel(match.phase, mode)}
          {match.officialScore ? ` · ${match.officialScore}` : ""}
        </p>
      </div>
      <span className="shrink-0 text-[11px] font-semibold tracking-[0.08em] uppercase">
        {DISPLAY_STATUS_LABEL[display]}
      </span>
    </li>
  );
}

function FieldBoardCard({
  board,
  mode,
}: {
  board: ControlHqFieldBoard;
  mode: ControlHqModel["mode"];
}) {
  return (
    <section
      className="flex min-w-0 flex-col gap-3 overflow-hidden border border-line bg-white p-4"
      data-control-field={board.fieldId ?? "unassigned"}
      aria-label={`Feldübersicht ${board.fieldName}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-bold tracking-wide text-navy uppercase">
            {board.fieldName}
          </h3>
          <p className="mt-1 text-[12px] text-muted">
            {board.liveCount} live · {board.scheduledCount} geplant ·{" "}
            {board.completedCount} beendet
          </p>
        </div>
        {board.liveCount > 0 ? (
          <span className="inline-flex h-7 shrink-0 items-center border border-brand-yellow bg-brand-yellow px-2.5 text-[11px] font-semibold tracking-[0.1em] text-navy uppercase">
            Aktiv
          </span>
        ) : null}
      </header>

      <div className="min-w-0">
        <p className="mb-2 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
          Aktuell
        </p>
        {board.current ? (
          <ul className="grid min-w-0 gap-2">
            <MatchLine match={board.current} mode={mode} />
          </ul>
        ) : (
          <p className="border border-dashed border-line px-3 py-3 text-[13px] text-muted">
            Kein laufendes Spiel
          </p>
        )}
      </div>

      <div className="min-w-0">
        <p className="mb-2 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
          Als Nächstes
        </p>
        {board.upcoming.length > 0 ? (
          <ul className="grid min-w-0 gap-2">
            {board.upcoming.map((match) => (
              <MatchLine key={match.id} match={match} mode={mode} />
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-muted">Keine weiteren geplanten Spiele</p>
        )}
      </div>

      {board.recentCompleted.length > 0 ? (
        <div className="min-w-0">
          <p className="mb-2 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
            Zuletzt beendet
          </p>
          <ul className="grid min-w-0 gap-2">
            {board.recentCompleted.map((match) => (
              <MatchLine key={match.id} match={match} mode={mode} />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

export function TournamentControlHq({
  model,
  realtimeEnabled,
  knockoutPreparation = null,
}: TournamentControlHqProps) {
  const { metrics } = model;

  return (
    <div className="grid gap-5" data-control-hq="true" aria-label="Smart Tournament Control">
      <section className="border border-line bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-wide text-navy uppercase">
              Turniersteuerung
            </h2>
            <p className="mt-2 max-w-2xl text-[14px] leading-6 text-muted">
              Überblick über alle Felder, Live-Spiele und Anstoßzeiten. Helfer-Zugänge
              (QR/Link) für das Live-Scoring pro Feld findest du unten.
            </p>
            {!model.scoringEnabled ? (
              <p className="mt-2 text-[13px] font-semibold text-navy">
                Bambini-Modus: Steuerung ohne Wertung / Tabellen / KO.
              </p>
            ) : null}
          </div>
          <div data-connection-panel className="min-w-[220px]">
            <p className="mb-2 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
              Verbindung
            </p>
            <LiveAutoRefresh
              enabled={realtimeEnabled}
              tournamentId={model.tournamentId}
              channelKey="control-hq"
            />
          </div>
        </div>
      </section>

      <TournamentProgressBar
        completed={metrics.completed}
        total={metrics.total}
        live={metrics.live}
      />

      {knockoutPreparation ? <ControlKnockoutPreparationPanel key={model.tournamentId} {...knockoutPreparation} /> : null}

      <section
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
        aria-label="Turnierkennzahlen"
      >
        <MetricCard label="Gesamt" value={metrics.total} />
        <MetricCard label="Live" value={metrics.live} emphasize={metrics.live > 0} />
        <MetricCard label="Geplant" value={metrics.scheduled} />
        <MetricCard label="Beendet" value={metrics.completed} />
        <MetricCard label="Felder" value={metrics.fieldsConfigured} />
        <MetricCard label="Ohne Feld" value={metrics.unassignedField} />
      </section>

      <section className="flex flex-wrap items-center gap-3 border border-line bg-surface px-4 py-3 text-[13px] text-ink">
        <span className="font-semibold text-navy">{model.liveMatchCountLabel}</span>
        <span className="text-muted">·</span>
        <span>
          Nächster Anstoß:{" "}
          <span className="font-semibold">
            {model.nextKickoffClock ?? "—"}
          </span>
        </span>
      </section>

      <section
        className={fieldGridClass(model.fields.length)}
        aria-label="Feldübersicht"
        data-field-count={model.fields.length}
      >
        {model.fields.map((board) => (
          <FieldBoardCard
            key={board.fieldId ?? `unassigned-${board.fieldName}`}
            board={board}
            mode={model.mode}
          />
        ))}
      </section>
    </div>
  );
}
