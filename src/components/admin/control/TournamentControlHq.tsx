import { LiveAutoRefresh } from "@/components/live/LiveAutoRefresh";
import type {
  ControlHqFieldBoard,
  ControlHqMatchRow,
  ControlHqModel,
} from "@/lib/control/control-hq-model";

type TournamentControlHqProps = {
  model: ControlHqModel;
  realtimeEnabled: boolean;
};

function statusTone(status: ControlHqMatchRow["status"]) {
  switch (status) {
    case "live":
      return "border-brand-yellow bg-[#fff8e0] text-navy";
    case "completed":
      return "border-line bg-surface text-muted";
    case "cancelled":
      return "border-line bg-white text-muted line-through";
    default:
      return "border-line bg-white text-ink";
  }
}

function statusLabel(status: ControlHqMatchRow["status"]) {
  switch (status) {
    case "live":
      return "Live";
    case "completed":
      return "Beendet";
    case "cancelled":
      return "Abgesagt";
    default:
      return "Geplant";
  }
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

function MatchLine({ match }: { match: ControlHqMatchRow }) {
  return (
    <li
      className={`flex flex-col gap-1 border px-3 py-2 sm:flex-row sm:items-center sm:justify-between ${statusTone(match.status)}`}
    >
      <div className="min-w-0">
        <p className="truncate text-[14px] font-semibold text-ink">
          {match.homeLabel}{" "}
          <span className="font-normal text-muted">vs</span> {match.awayLabel}
        </p>
        <p className="text-[12px] text-muted">
          {match.scheduledClock ?? "ohne Anstoß"} · {match.durationMinutes} Min ·{" "}
          {match.phase === "knockout" ? "KO" : "Gruppe"}
          {match.officialScore ? ` · ${match.officialScore}` : ""}
        </p>
      </div>
      <span className="shrink-0 text-[11px] font-semibold tracking-[0.08em] uppercase">
        {statusLabel(match.status)}
      </span>
    </li>
  );
}

function FieldBoardCard({ board }: { board: ControlHqFieldBoard }) {
  return (
    <section
      className="flex flex-col gap-3 border border-line bg-white p-4"
      data-control-field={board.fieldId ?? "unassigned"}
      aria-label={`Feldübersicht ${board.fieldName}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
        <div>
          <h3 className="font-display text-lg font-bold tracking-wide text-navy uppercase">
            {board.fieldName}
          </h3>
          <p className="mt-1 text-[12px] text-muted">
            {board.liveCount} live · {board.scheduledCount} geplant ·{" "}
            {board.completedCount} beendet
          </p>
        </div>
        {board.liveCount > 0 ? (
          <span className="inline-flex h-7 items-center border border-brand-yellow bg-brand-yellow px-2.5 text-[11px] font-semibold tracking-[0.1em] text-navy uppercase">
            Aktiv
          </span>
        ) : null}
      </header>

      <div>
        <p className="mb-2 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
          Aktuell
        </p>
        {board.current ? (
          <ul className="grid gap-2">
            <MatchLine match={board.current} />
          </ul>
        ) : (
          <p className="border border-dashed border-line px-3 py-3 text-[13px] text-muted">
            Kein laufendes Spiel
          </p>
        )}
      </div>

      <div>
        <p className="mb-2 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
          Als Nächstes
        </p>
        {board.upcoming.length > 0 ? (
          <ul className="grid gap-2">
            {board.upcoming.map((match) => (
              <MatchLine key={match.id} match={match} />
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-muted">Keine weiteren geplanten Spiele</p>
        )}
      </div>

      {board.recentCompleted.length > 0 ? (
        <div>
          <p className="mb-2 text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
            Zuletzt beendet
          </p>
          <ul className="grid gap-2">
            {board.recentCompleted.map((match) => (
              <MatchLine key={match.id} match={match} />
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
}: TournamentControlHqProps) {
  const { metrics } = model;

  return (
    <div className="grid gap-5" data-control-hq="true" aria-label="Smart Tournament Control">
      <section className="border border-line bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.14em] text-brand-blue uppercase">
              Release 7.1 · Control HQ
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-navy uppercase">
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
            />
          </div>
        </div>
      </section>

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
        className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        aria-label="Feldübersicht"
      >
        {model.fields.map((board) => (
          <FieldBoardCard
            key={board.fieldId ?? `unassigned-${board.fieldName}`}
            board={board}
          />
        ))}
      </section>
    </div>
  );
}
