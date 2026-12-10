import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HelperTokenExchange } from "@/components/helper/HelperTokenExchange";
import { resolveHelperContext } from "@/lib/db/helper-field-queries";
import { helperLandingPath, isValidHelperTokenFormat } from "@/lib/control/helper-tokens";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Helfer-Zugang",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type HelperPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function HelperEntryPage({ searchParams }: HelperPageProps) {
  const params = await searchParams;
  const rawToken = Array.isArray(params.token) ? params.token[0] : params.token;

  if (rawToken && isValidHelperTokenFormat(rawToken)) {
    return (
      <main id="inhalt" className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-5 py-10">
        <p className="text-[10px] font-semibold tracking-[0.14em] text-helper-accent uppercase">
          VfL Tournament Hub · Helfer
        </p>
        <h1 className="font-display text-3xl font-bold tracking-wide text-helper-heading uppercase">
          Helfer-Zugang
        </h1>
        <HelperTokenExchange token={rawToken} />
      </main>
    );
  }

  // No (valid) token: continue an existing session if there is one.
  const resolved = await resolveHelperContext();
  if (resolved.ok) {
    redirect(
      helperLandingPath(resolved.context.fieldIds, resolved.context.fieldId),
    );
  }

  return (
    <main id="inhalt" className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-5 py-10">
      <p className="text-[10px] font-semibold tracking-[0.14em] text-helper-accent uppercase">
        VfL Tournament Hub · Helfer
      </p>
      <h1 className="font-display text-3xl font-bold tracking-wide text-helper-heading uppercase">
        Helfer-Zugang
      </h1>
      <p className="border border-helper-line bg-helper-card px-4 py-4 text-[15px] leading-6 text-helper-ink">
        {rawToken
          ? "Der Helfer-Link ist ungültig. "
          : "Kein aktiver Helfer-Zugang. "}
        Bitte den QR-Code oder Link der Turnierleitung für dein Feld erneut öffnen.
      </p>
    </main>
  );
}
