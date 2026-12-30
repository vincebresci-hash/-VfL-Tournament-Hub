import { getHelperMatchCenter } from "@/lib/db/match-center-queries";
import { HelperBambiniSponsorButton } from "@/components/helper/HelperBambiniSponsorButton";
import { getHelperBambiniSponsor } from "@/lib/db/bambini-sponsor-queries";
import { HelperGoalTickerButton } from "@/components/helper/HelperGoalTickerButton";
import { getHelperGoalTickerSettings } from "@/lib/db/goal-ticker-queries";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { HelperFieldBoard } from "@/components/helper/HelperFieldBoard";
import { HelperFieldSwitcher } from "@/components/helper/HelperFieldSwitcher";
import { HelperMessages } from "@/components/helper/HelperMessages";
import { HelperTableLink } from "@/components/helper/HelperTableLink";
import { resolveHelperViewField } from "@/lib/control/helper-field-access";
import { listForHelper } from "@/lib/db/live-message-queries";
import {
  loadHelperFieldView,
  resolveHelperContext,
} from "@/lib/db/helper-field-queries";
import { loadHelperKnockoutPreparation } from "@/lib/db/helper-knockout-preparation-queries";
import { helperFieldPath } from "@/lib/control/helper-tokens";
import { isModuleFWritesEnabled } from "@/lib/admin/ops-write-gates";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Helfer · Feld",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type HelperFieldPageProps = {
  params: Promise<{ fieldId: string }>;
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

export default async function HelperFieldPage({ params }: HelperFieldPageProps) {
  const { fieldId } = await params;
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

  // Sessions grant a set of fields (>= 1): never render a field outside it,
  // fall back to the primary field. Read-only: no exchange, no session extension.
  const access = resolveHelperViewField({
    requestedFieldId: fieldId,
    primaryFieldId: resolved.context.fieldId,
    fieldIds: resolved.context.fieldIds,
  });
  if (!access.allowed) {
    redirect(helperFieldPath(access.redirectFieldId));
  }

  const view = await loadHelperFieldView(resolved.context, access.fieldId);
  if (!view) {
    return (
      <Notice title="Feld nicht gefunden">
        Die Felddaten konnten nicht geladen werden. Bitte die Seite neu laden oder die
        Turnierleitung informieren.
      </Notice>
    );
  }

  // Release 7.1E: public + helpers + THIS field's messages (session-scoped).
  const messages = await listForHelper({
    tournamentId: resolved.context.tournamentId,
    fieldId: view.fieldId,
  });

  const [knockoutPreparation, ticker, bambiniSponsor, matchCenter] = await Promise.all([
    loadHelperKnockoutPreparation(resolved.context),
    view.scoringEnabled ? getHelperGoalTickerSettings(resolved.context.tournamentId, view.fieldId) : null,
    !view.scoringEnabled ? getHelperBambiniSponsor(resolved.context.tournamentId,view.fieldId,resolved.context.sessionHash) : null,
    view.scoringEnabled ? getHelperMatchCenter(resolved.context.tournamentId,view.fieldId,resolved.context.sessionHash) : null,
  ]);

  return (
    <main
      id="inhalt"
      className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(11,74,160,0.16),_transparent_34%),linear-gradient(180deg,var(--helper-page-bg),var(--helper-page-surface))] px-3 py-4 sm:px-6 sm:py-8"
    >
      <HelperFieldSwitcher
        fields={view.grantedFields}
        activeFieldId={view.fieldId}
      />
      <div className="mx-auto mb-5 w-full max-w-3xl">
        {view.scoringEnabled ? <HelperTableLink /> : null}
        {ticker ? <HelperGoalTickerButton key={view.fieldId} fieldId={view.fieldId} enabled={ticker.enabled} mode={ticker.mode} sponsorIds={ticker.sponsorIds} sponsors={ticker.sponsors}/> : null}
        {bambiniSponsor ? <HelperBambiniSponsorButton key={view.fieldId} fieldId={view.fieldId} initial={bambiniSponsor.settings} sponsors={bambiniSponsor.sponsors}/> : null}
        <HelperMessages messages={messages} />
      </div>
      <HelperFieldBoard
        key={view.fieldId}
        view={view}
        matchCenter={matchCenter}
        knockoutAssignEnabled={isModuleFWritesEnabled()}
        knockoutPreparation={knockoutPreparation}
        knockoutPreviewReadOnly={process.env.VERCEL_ENV === "preview"}
      />
    </main>
  );
}

