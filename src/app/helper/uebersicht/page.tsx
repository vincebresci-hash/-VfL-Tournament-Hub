import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { HelperAccessValidity } from "@/components/helper/HelperAccessValidity";
import { HelperKnockoutPreparationPanel } from "@/components/helper/HelperKnockoutPreparationPanel";
import { loadHelperKnockoutPreparation } from "@/lib/db/helper-knockout-preparation-queries";
import { HelperFieldBoard } from "@/components/helper/HelperFieldBoard";
import { HelperTogetherStart } from "@/components/helper/HelperTogetherStart";
import { HelperFieldSwitcher } from "@/components/helper/HelperFieldSwitcher";
import { HelperMessages } from "@/components/helper/HelperMessages";
import { HelperTableLink } from "@/components/helper/HelperTableLink";
import { HelperGoalTickerButton } from "@/components/helper/HelperGoalTickerButton";
import { getHelperOverviewGoalTickerSettings } from "@/lib/db/goal-ticker-queries";
import { LiveAutoRefresh } from "@/components/live/LiveAutoRefresh";
import { computeHelperTournamentProgress } from "@/lib/control/helper-tournament-progress";
import {
  loadHelperFieldView,
  resolveHelperContext,
  type HelperFieldView,
} from "@/lib/db/helper-field-queries";
import { listForHelper } from "@/lib/db/live-message-queries";
import { helperFieldPath, helperOverviewPath } from "@/lib/control/helper-tokens";
import { cn } from "@/lib/cn";
import { isModuleFWritesEnabled } from "@/lib/admin/ops-write-gates";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Helfer · Übersicht",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main id="inhalt" className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-5 py-10">
      <p className="text-[10px] font-semibold tracking-[0.14em] text-helper-accent uppercase">
        VfL Tournament Hub · Helfer
      </p>
      <h1 className="font-display text-3xl font-bold tracking-wide text-helper-heading uppercase">
        {title}
      </h1>
      <p className="border border-helper-line bg-helper-card px-4 py-4 text-[15px] leading-6 text-helper-ink">
        {children}
      </p>
    </main>
  );
}

function overviewShellClass(fieldCount: number) {
  // Multi-field: use available desktop/ultrawide width; single-field redirects away.
  if (fieldCount >= 3) return "mx-auto w-full max-w-[100rem]";
  if (fieldCount === 2) return "mx-auto w-full max-w-[90rem]";
  return "mx-auto w-full max-w-7xl";
}

function overviewGridClass(fieldCount: number) {
  if (fieldCount <= 1) return "grid grid-cols-1 gap-5";
  if (fieldCount === 2) {
    // Two equal columns from tablet up.
    return "grid grid-cols-1 gap-5 md:grid-cols-2";
  }
  if (fieldCount === 3) {
    // Three equal columns on desktop; stack on phone/tablet.
    return "grid grid-cols-1 gap-5 lg:grid-cols-3";
  }
  return "grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";
}

export default async function HelperOverviewPage() {
  const resolved = await resolveHelperContext();

  if (!resolved.ok) {
    return resolved.reason === "unavailable" ? (
      <Notice title="Nicht verfügbar">
        Der Helfer-Dienst ist derzeit nicht verfügbar. Bitte die Turnierleitung informieren.
      </Notice>
    ) : (
      <Notice title="Zugang abgelaufen">
        Dein Helfer-Zugang ist ungültig, abgelaufen oder wurde widerrufen. Bitte den
        QR-Code oder Link der Turnierleitung erneut öffnen.
      </Notice>
    );
  }

  const { context } = resolved;

  // Single-field access keeps the legacy detail board (no overview chrome).
  if (context.fieldIds.length < 2) {
    redirect(helperFieldPath(context.fieldId));
  }

  const views = (
    await Promise.all(
      context.fieldIds.map((fieldId) => loadHelperFieldView(context, fieldId)),
    )
  ).filter((view): view is HelperFieldView => Boolean(view));

  if (views.length === 0) {
    return (
      <Notice title="Felder nicht gefunden">
        Die Felddaten konnten nicht geladen werden. Bitte die Seite neu laden oder die
        Turnierleitung informieren.
      </Notice>
    );
  }

  // One shared server clock anchor for every field in the same overview.
  const sharedServerNowIso = new Date().toISOString();
  const primary = { ...views[0]!, serverNowIso: sharedServerNowIso };
  const messages = await listForHelper({
    tournamentId: context.tournamentId,
    fieldId: primary.fieldId,
  });
  const [knockoutPreparation, tickers] = await Promise.all([
    loadHelperKnockoutPreparation(context),
    primary.scoringEnabled
      ? getHelperOverviewGoalTickerSettings(context.tournamentId, views.filter(view => view.scoringEnabled).map(view => view.fieldId))
      : null,
  ]);
  const progress = computeHelperTournamentProgress(
    primary.tournamentMatches,
    Date.parse(primary.serverNowIso),
  );

  return (
    <main
      id="inhalt"
      className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(11,74,160,0.16),_transparent_34%),linear-gradient(180deg,var(--helper-page-bg),var(--helper-page-surface))] px-3 py-4 sm:px-6 sm:py-8"
      data-helper-overview="true"
    >
      <div className={cn("mb-4", overviewShellClass(views.length))}>
        <p className="text-[10px] font-semibold tracking-[0.14em] text-helper-accent uppercase">
          VfL Tournament Hub · Helfer
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-wide text-helper-heading uppercase">
          Meine Felder
        </h1>
        <p className="mt-1 text-[14px] text-helper-muted">{primary.tournamentName}</p>
        <div className="mt-3 rounded-[1.1rem] border border-helper-line bg-helper-card px-4 py-3">
          <HelperAccessValidity
            createdAt={primary.accessCreatedAt}
            expiresAt={primary.accessExpiresAt}
            serverNowIso={primary.serverNowIso}
            online
          />
        </div>
        {progress.total > 0 ? (
          <div
            className="mt-3 rounded-[1.1rem] border border-helper-line bg-helper-card px-4 py-3"
            data-helper-overview-tournament-progress="true"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-helper-muted uppercase">
                Gesamtturnier
              </p>
              <p className="text-[12px] tabular-nums text-helper-ink">
                {progress.completed}/{progress.total} beendet · {progress.percent}%
              </p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-helper-line">
              <div
                className="h-full rounded-full bg-brand-yellow"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        ) : null}
        {knockoutPreparation ? (
          <div className="mt-3">
            <HelperKnockoutPreparationPanel
              model={knockoutPreparation}
              writesEnabled={isModuleFWritesEnabled()}
              previewReadOnly={process.env.VERCEL_ENV === "preview"}
              accessExpiresAt={primary.accessExpiresAt}
              serverNowIso={primary.serverNowIso}
              pairingsHref="#helper-ko-paarungen-overview"
            />
          </div>
        ) : null}
        {primary.scoringEnabled ? <div className="mt-3"><HelperTableLink /></div> : null}
        <div className="mt-3">
          <HelperMessages messages={messages} />
        </div>
        <div
          className="mt-3 rounded-[1.1rem] border border-helper-line bg-helper-card px-4 py-3 [&_button]:border-helper-line [&_button]:bg-helper-surface [&_button]:text-helper-ink"
          data-connection-panel
          data-helper-overview-live="true"
        >
          <LiveAutoRefresh
            enabled
            tournamentId={context.tournamentId}
            intervalMs={15_000}
          />
        </div>
      </div>

      <HelperFieldSwitcher
        fields={primary.grantedFields}
        activeFieldId="__overview__"
        overviewHref={helperOverviewPath()}
      />

      <div className={cn("mb-4", overviewShellClass(views.length))}>
        <HelperTogetherStart views={views} expectedFieldIds={context.fieldIds} previewReadOnly={process.env.VERCEL_ENV === "preview"} />
      </div>

      <div
        className={cn(overviewShellClass(views.length), overviewGridClass(views.length))}
        id="helper-ko-paarungen-overview"
        data-helper-overview-grid={views.length}
      >
        {views.map((view) => (
          <section
            key={view.fieldId}
            aria-label={view.fieldName}
            className="min-w-0 overflow-hidden"
            data-helper-overview-field={view.fieldId}
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <Link
                href={helperFieldPath(view.fieldId)}
                prefetch={false}
                className="text-[12px] font-semibold text-helper-accent underline-offset-2 hover:underline"
              >
                Nur dieses Feld
              </Link>
            </div>
            {tickers?.get(view.fieldId) ? (() => {
              const ticker = tickers.get(view.fieldId)!;
              return <HelperGoalTickerButton key={view.fieldId} fieldId={view.fieldId} enabled={ticker.enabled} mode={ticker.mode} sponsorIds={ticker.sponsorIds} sponsors={ticker.sponsors}/>;
            })() : null}
            <HelperFieldBoard
              key={view.fieldId}
              view={{ ...view, serverNowIso: sharedServerNowIso }}
              chrome="overview-card"
              knockoutAssignEnabled={isModuleFWritesEnabled()}
            />
          </section>
        ))}
      </div>
    </main>
  );
}
