import { progressFromMatchStatuses } from "@/lib/live/tournament-progress";

export function LiveTournamentProgress({
  matches,
}: {
  matches: readonly { status: string }[];
}) {
  const progress = progressFromMatchStatuses(matches);
  if (progress.total === 0) return null;

  return (
    <section
      className="border border-line bg-white px-4 py-3 sm:px-5"
      aria-label="Turnierfortschritt"
      data-live-progress="true"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">
            Turnierfortschritt
          </p>
          <p className="mt-1 text-[14px] text-ink">
            <span className="font-semibold text-navy">{progress.completed}</span> von{" "}
            <span className="font-semibold text-navy">{progress.total}</span> Spielen beendet
            {progress.live > 0 ? (
              <>
                {" "}
                · <span className="font-semibold text-emerald-800">{progress.live} live</span>
              </>
            ) : null}
          </p>
        </div>
        <p className="font-display text-xl font-bold tracking-wide text-navy tabular-nums">
          {progress.percent}&nbsp;%
        </p>
      </div>
      <div
        className="mt-3 h-2.5 w-full overflow-hidden border border-line bg-surface"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        aria-label={`Fortschritt ${progress.percent} Prozent`}
      >
        <div
          className="h-full bg-brand-yellow transition-[width] duration-500 ease-out"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
    </section>
  );
}
