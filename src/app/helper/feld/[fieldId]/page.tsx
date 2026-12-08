import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { HelperFieldBoard } from "@/components/helper/HelperFieldBoard";
import { HelperMessages } from "@/components/helper/HelperMessages";
import { listForHelper } from "@/lib/db/live-message-queries";
import {
  loadHelperFieldView,
  resolveHelperContext,
} from "@/lib/db/helper-field-queries";
import { helperFieldPath } from "@/lib/control/helper-tokens";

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

  // Sessions are field-scoped: never render another field.
  if (resolved.context.fieldId !== fieldId) {
    redirect(helperFieldPath(resolved.context.fieldId));
  }

  const view = await loadHelperFieldView(resolved.context);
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
    fieldId: resolved.context.fieldId,
  });

  return (
    <main
      id="inhalt"
      className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(11,74,160,0.16),_transparent_34%),linear-gradient(180deg,var(--helper-page-bg),var(--helper-page-surface))] px-3 py-4 sm:px-6 sm:py-8"
    >
      <div className="mx-auto mb-5 w-full max-w-3xl">
        <HelperMessages messages={messages} />
      </div>
      <HelperFieldBoard view={view} />
    </main>
  );
}
