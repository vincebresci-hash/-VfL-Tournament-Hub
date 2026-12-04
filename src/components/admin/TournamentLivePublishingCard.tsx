"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  adminCardShellClass,
  adminPrimaryButtonClass,
  adminSecondaryButtonClass,
  adminSectionTitleClass,
} from "@/components/admin/AdminPanel";
import { setTournamentLivePublishedAction } from "@/lib/live/publishing-actions";
import { getSiteUrl } from "@/lib/site";

export function TournamentLivePublishingCard({
  tournamentId,
  initialPublishedAt,
  hasSchedule,
}: {
  tournamentId: string;
  initialPublishedAt: string | null;
  hasSchedule: boolean;
}) {
  const router = useRouter();
  const [publishedAt, setPublishedAt] = useState(initialPublishedAt);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const livePath = `/live/${tournamentId}`;
  const liveUrl = `${getSiteUrl()}${livePath}`;

  async function toggle() {
    setPending(true);
    setMessage(null);
    const result = await setTournamentLivePublishedAction(tournamentId, !publishedAt);
    setPending(false);
    if (result.error) return setMessage(result.error);
    setPublishedAt(result.publishedAt ?? null);
    router.refresh();
  }

  async function copyLink() {
    await navigator.clipboard.writeText(liveUrl);
    setMessage("Live-Link kopiert.");
  }

  return (
    <section className={`${adminCardShellClass} p-4 sm:p-5`}>
      <h2 className={adminSectionTitleClass}>Smart Live & QR</h2>
      <p className="mt-2 text-[14px] leading-6 text-muted">
        Der Link verwendet die stabile Turnier-ID und bleibt bei Namensänderungen unverändert.
      </p>
      <div className="mt-4 rounded-lg border border-line bg-surface p-3">
        <p className="break-all font-mono text-[12px] text-ink">{liveUrl}</p>
        <p className="mt-2 text-[12px] font-semibold text-muted">
          {publishedAt ? "Öffentlich freigegeben" : hasSchedule ? "Entwurf – nicht öffentlich" : "Noch kein gespeicherter Spielplan"}
        </p>
      </div>
      {message ? <p className="mt-3 text-[13px] text-ink" role="status">{message}</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={adminPrimaryButtonClass} disabled={pending || (!publishedAt && !hasSchedule)} onClick={toggle}>
          {pending ? "Speichern…" : publishedAt ? "Live-Freigabe zurückziehen" : "Live-Seite veröffentlichen"}
        </button>
        <button type="button" className={adminSecondaryButtonClass} onClick={copyLink}>Link kopieren</button>
        {publishedAt ? <Link href={livePath} target="_blank" className={adminSecondaryButtonClass}>Live-Seite öffnen</Link> : null}
        {publishedAt ? <Link href={`${livePath}/qr`} target="_blank" className={adminSecondaryButtonClass}>QR & Plakate</Link> : null}
      </div>
    </section>
  );
}
