"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./GoalTickerBanner.module.css";
import { computeMatchCountdown, serverClockOffsetMs } from "@/lib/control/match-countdown";
import { bambiniSponsorEvent, resolveBambiniSponsor, BAMBINI_BANNER_MS, BAMBINI_SNAPSHOT_MAX_AGE_MS,
  type BambiniSponsorSettings, type BambiniSponsorTrigger } from "@/lib/live/bambini-sponsor";
import type { TournamentSponsors } from "@/types/partner";
import type { TournamentMatchRecord } from "@/types/schedule";

const headings: Record<BambiniSponsorTrigger, string> = {
  kickoff: "ANPFIFF!", half: "SPIELSPASS PUR!", break: "SPIELPAUSE", manual: "SPIELSPASS PUR!",
};

function seenEvent(fieldId: string, key: string, seen: Set<string>) {
  if (seen.has(key)) return true;
  // Best-effort once per viewer/tab, including transitions between live and
  // pause cards. Storage failure must never interfere with the live page.
  try {
    const storageKey = "vfl:bambini-sponsor:" + fieldId;
    const raw: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? "[]");
    const keys = Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string").slice(-23) : [];
    if (keys.includes(key)) return true;
    sessionStorage.setItem(storageKey, JSON.stringify([...keys, key]));
  } catch { /* local storage unavailable */ }
  seen.add(key);
  return false;
}

export function BambiniSponsorLive({ fieldId, fieldLabel, settings, sponsors, match, serverNowIso, snapshotAt, standalone = false }: {
  fieldId: string; fieldLabel: string; settings: BambiniSponsorSettings; sponsors: TournamentSponsors;
  match: TournamentMatchRecord | null; serverNowIso: string; snapshotAt: string; standalone?: boolean;
}) {
  const [now,setNow]=useState(()=>Date.parse(serverNowIso));
  const [active,setActive]=useState<{ key:string; trigger:BambiniSponsorTrigger; until:number }|null>(null);
  const seen=useRef(new Set<string>());
  const [failedSrc,setFailedSrc]=useState<string|null>(null);
  const sponsor=resolveBambiniSponsor(settings,sponsors);
  const sponsorId=sponsor?.id??null;
  useEffect(()=>{
    if(!settings.enabled||!sponsorId)return;
    const offset=serverClockOffsetMs(serverNowIso,Date.now());
    const update=()=>setNow(Date.now()+offset);
    const first=window.setTimeout(update,0);
    // Browser-local only; no fetch, router refresh or realtime connection.
    const timer=window.setInterval(update,1000);
    return ()=>{window.clearTimeout(first);window.clearInterval(timer);};
  },[serverNowIso,settings.enabled,sponsorId]);
  const countdown=match?.status==="live"?computeMatchCountdown({actualStartedAt:match.actualStartedAt,durationMinutes:match.durationMinutes,pauseTotalSeconds:match.pauseTotalSeconds,pausedAt:match.pausedAt},now):null;
  const event=sponsor?bambiniSponsorEvent({
    fieldId, settings, match, elapsedSeconds:countdown?.hasTimestamps?countdown.elapsedSeconds:null,
    paused:countdown?.isPaused??false,now,snapshotAt,
  }):null;
  const key=event?.key??null,trigger=event?.trigger??null;
  useEffect(()=>{
    if(!key||!trigger||!sponsorId)return;
    const timer=window.setTimeout(()=>{
      if(seenEvent(fieldId,key,seen.current))return;
      setActive({key,trigger,until:Date.now()+BAMBINI_BANNER_MS});
    },0);
    return ()=>window.clearTimeout(timer);
  },[fieldId,key,trigger,sponsorId]);
  useEffect(()=>{
    if(!active)return;
    const timeout=window.setTimeout(()=>setActive(null),Math.max(0,active.until-Date.now()));
    return ()=>window.clearTimeout(timeout);
  },[active]);
  if(!sponsor||!active||!settings.enabled||!Number.isFinite(Date.parse(snapshotAt))||
    now-Date.parse(snapshotAt)>BAMBINI_SNAPSHOT_MAX_AGE_MS)return null;
  return <div key={active.key} role="status" data-bambini-live-sponsor={active.trigger} data-bambini-field={fieldId}
    className={styles.entrance+" mt-3 min-w-0 rounded-xl border-2 border-[#d6a600] bg-brand-yellow p-3 text-center text-navy"}>
    {standalone?<p className="mb-1 text-xs font-semibold uppercase">{fieldLabel}</p>:null}
    <p className="font-display text-3xl font-bold leading-none">{headings[active.trigger]}</p>
    <div className="mx-auto mt-3 flex w-full max-w-[16rem] min-w-0 flex-col items-center gap-1 rounded-lg bg-white px-3 py-2">
      <span className="text-[11px] font-semibold tracking-wide">Präsentiert von</span>
      {sponsor.logoUrl&&failedSrc!==sponsor.logoUrl?
        <Image unoptimized src={sponsor.logoUrl} alt={sponsor.name} width={220} height={56}
          className="h-14 w-full max-w-[220px] object-contain" onError={()=>setFailedSrc(sponsor.logoUrl)}/>:
        <strong className="font-display break-words text-xl font-bold">{sponsor.name}</strong>}
    </div>
  </div>;
}
