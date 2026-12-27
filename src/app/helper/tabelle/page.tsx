import type { Metadata } from "next";
import { loadHelperTableSnapshot } from "@/lib/db/helper-table-snapshot";
import { HelperTableClient } from "@/components/helper/HelperTableClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Helfer · Tabelle",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function HelperTablePage() {
  const result = await loadHelperTableSnapshot();
  if (result.kind === "invalid") return <main className="p-5">Helfer-Zugang ungültig oder nicht verfügbar. Bitte den gültigen QR-Code öffnen.</main>;
  if (result.kind === "unavailable") return <main className="p-5 space-y-3">
    {result.back ? <a href={result.back}>← Feldsteuerung</a> : null}
    <p>Tabelle momentan nicht verfügbar.</p>
    <a href="/helper/tabelle">Tabelle aktualisieren</a>
  </main>;
  return <HelperTableClient initial={result.snapshot} />;
}
