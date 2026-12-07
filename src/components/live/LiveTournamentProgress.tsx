import { progressFromMatchStatuses } from "@/lib/live/tournament-progress";
import { formatBerlinClock } from "@/lib/schedule/datetime";
import { cn } from "@/lib/cn";

type ProgressMatch = {
  status: string;
  pausedAt?: string | null;
};

export function LiveTournamentProgress({
  matches,
  plannedEndIso = null,
  predictedEndIso = null,
  delayMinutes = 0,
}: {
  matches: readonly ProgressMatch[];
  plannedEndIso?: string | null;
  predictedEndIso?: string | null;
  delayMinutes?: number;
}) {
  const progress = progressFromMatchStatuses(matches);
  if (progress.total === 0) return null;

  const completedPct =
    progress.total === 0 ? 0 : (progress.completed / progress.total) * 100;
  const livePct = progress.total === 0 ? 0 : (progress.live / progress.total) * 100;
  const pausedPct =
    progress.total === 0 ? 0 : (progress.paused / progress.total) * 100;

  const plannedClock = formatBerlinClock(plannedEndIso);
  const predictedClock = formatBerlinClock(predictedEndIso);
  const showEndMeta =
    Boolean(predictedClock) &&
    (delayMinutes > 0 || (plannedClock != null && predictedClock !== plannedClock));

  return (
    <section
      className="min-w-0 max-w-full border border-line bg-white px-3 py-2.5 sm:px-5 sm:py-3"
      aria-label="Turnierfortschritt"
      data-live-progress="true"
    >
      <div className="flex min-w-0 max-w-full flex-wrap items-end justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
            Turnierfortschritt
          </p>
          <p className="mt-1 text-[13px] leading-5 text-ink sm:text-[14px]">
            <span className="font-semibold text-navy">{progress.completed}</span>/
            <span className="font-semibold text-navy">{progress.total}</span> beendet
            {progress.live > 0 ? (
              <>
                {" "}
                · <span className="font-semibold text-emerald-800">{progress.live} live</span>
              </>
            ) : null}
            {progress.paused > 0 ? (
              <>
                {" "}
                · <span className="font-semibold text-amber-800">{progress.paused} Pause</span>
              </>
            ) : null}
            {progress.pending > 0 ? (
              <>
                {" "}
                · <span className="text-muted">{progress.pending} offen</span>
              </>
            ) : null}
          </p>
          {showEndMeta ? (
            <p className="mt-1 text-[12px] text-muted">
              {plannedClock ? <>Ende geplant {plannedClock}</> : null}
              {plannedClock && predictedClock ? " · " : null}
              {predictedClock ? (
                <span className={cn(delayMinutes > 0 && "font-semibold text-navy")}>
                  Prognose {predictedClock}
                  {delayMinutes > 0 ? ` (+${delayMinutes} Min.)` : ""}
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
        <p className="shrink-0 font-display text-xl font-bold tracking-wide text-navy tabular-nums">
          {progress.percent}&nbsp;%
        </p>
      </div>
      <div
        className="mt-2.5 flex h-2.5 w-full max-w-full min-w-0 overflow-hidden border border-line bg-surface"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        aria-label={`Fortschritt ${progress.percent} Prozent`}
      >
        <span
          className="h-full bg-emerald-600 transition-[width] duration-500 ease-out"
          style={{ width: `${completedPct}%` }}
          title="Beendet"
        />
        <span
          className="h-full bg-brand-yellow transition-[width] duration-500 ease-out"
          style={{ width: `${livePct}%` }}
          title="Live"
        />
        <span
          className="h-full bg-amber-400 transition-[width] duration-500 ease-out"
          style={{ width: `${pausedPct}%` }}
          title="Pause"
        />
      </div>
    </section>
  );
}
