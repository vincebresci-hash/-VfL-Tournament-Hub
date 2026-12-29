"use client";

import { useState } from "react";
import Image from "next/image";
import styles from "./GoalTickerBanner.module.css";

type GoalBannerProps = {
  score: string;
  teamLabel: string;
  sponsor: { name: string; logoUrl: string | null } | null;
  preview?: boolean;
};

// Both the isolated design preview and the public live card use this presentation.
// Goal detection, sponsor selection and visibility duration belong to the caller.
export function GoalTickerBanner({ score, teamLabel, sponsor, preview = false }: GoalBannerProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return (
    <div
      role="status"
      data-goal-animation={preview ? undefined : "true"}
      data-preview-goal-banner={preview ? true : undefined}
      className={`${styles.entrance} ${preview ? "mt-4 " : ""}min-w-0 overflow-hidden rounded-xl border-2 border-[#d6a600] bg-brand-yellow px-3 py-3 text-center text-navy shadow-sm`}
    >
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <p className="font-display text-4xl font-extrabold leading-none tracking-tight">TOR!</p>
        <p className="rounded-lg bg-navy px-3 py-1 font-display text-2xl font-bold leading-none tracking-wide text-white tabular-nums">{score}</p>
      </div>
      <p className="mt-1.5 break-words text-sm font-bold leading-snug">{teamLabel}</p>
      {sponsor ? (
        <div className="mx-auto mt-3 flex w-full max-w-[16rem] min-w-0 flex-col items-center gap-1 rounded-lg bg-white px-3 py-2">
          <span className="text-[11px] font-semibold tracking-wide text-navy">Tor präsentiert von</span>
          {sponsor.logoUrl && failedSrc !== sponsor.logoUrl ? (
            <Image
              src={sponsor.logoUrl}
              alt={sponsor.name}
              width={220}
              height={56}
              unoptimized
              className="h-14 w-full max-w-[220px] object-contain"
              onError={() => setFailedSrc(sponsor.logoUrl)}
            />
          ) : (
            <strong className="max-w-full break-words text-sm leading-snug">{sponsor.name}</strong>
          )}
        </div>
      ) : null}
    </div>
  );
}
