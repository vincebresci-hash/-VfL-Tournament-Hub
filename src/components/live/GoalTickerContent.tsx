"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { goalSponsor, type GoalEvent, type GoalTickerSettings } from "@/lib/live/goal-ticker";
import type { TournamentSponsors } from "@/types/partner";

export function GoalTickerContent({events,settings,sponsors,homeLabel,awayLabel,live,snapshotTimeIso}: {
  events: GoalEvent[]; settings: GoalTickerSettings; sponsors: TournamentSponsors; homeLabel:string; awayLabel:string; live:boolean; snapshotTimeIso:string;
}) {
  const last=events.at(-1);
  const lastId=last?.id??0, lastHome=last?.home??0, lastAway=last?.away??0, recordedAt=last?.recordedAt??"";
  const seen=useRef(lastId);
  const [active,setActive]=useState<{id:number;home:number;away:number}|null>(null);
  useEffect(()=>{
    if (!lastId || lastId<=seen.current) return;
    seen.current=lastId;
    if (!live || !settings.animation) return;
    const age=Date.parse(snapshotTimeIso)-Date.parse(recordedAt);
    if(!Number.isFinite(age) || age < -2000 || age>120_000) return;
    const timer=setTimeout(()=>setActive({id:lastId,home:lastHome,away:lastAway}),0);
    return ()=>clearTimeout(timer);
  },[lastId,recordedAt,lastHome,lastAway,live,settings.animation,snapshotTimeIso]); // snapshot-driven, never polls
  useEffect(()=>{
    if (!active) return;
    const expiry=setTimeout(()=>setActive(null),8_000);
    return ()=>clearTimeout(expiry);
  },[active]);
  const label=(ev:GoalEvent)=>ev.side==="home"?homeLabel:awayLabel;
  const sponsor=last?goalSponsor(settings,sponsors,last.home+last.away-1):null;
  if (!last) return null;
  return <div className="mt-3 space-y-2 border-t border-line pt-3" data-goal-ticker="true">
    {live && settings.animation && active?.id===last.id && active.home===last.home && active.away===last.away ? <div role="status" key={last.id} className="rounded-lg border border-brand-yellow bg-brand-yellow/10 p-3 text-center motion-safe:animate-pulse" data-goal-animation="true">
      <p className="font-display text-xl font-bold text-ink">TOR! · {last.home}:{last.away}</p>
      <p className="text-sm font-semibold text-ink">{label(last)}</p>
      {sponsor?<div className="mx-auto mt-2 flex w-fit flex-wrap items-center justify-center gap-2 text-xs text-muted">
        <span>Tor präsentiert von</span>{sponsor.logoUrl?<Image unoptimized src={sponsor.logoUrl} alt={sponsor.name} width={110} height={32} className="h-8 w-auto max-w-[110px] object-contain"/>:<strong>{sponsor.name}</strong>}
      </div>:null}
    </div>:null}
    {settings.history?<details className="rounded-lg border border-line px-3 py-2 text-sm text-ink">
      <summary className="cursor-pointer font-semibold">Torverlauf · {events.length}</summary>
      <ol className="mt-2 space-y-2">{[...events].reverse().map(ev=><li key={ev.id} className="flex items-center justify-between gap-2 border-t border-line pt-2">
        <span>{Math.floor(ev.elapsedSeconds/60)}:{String(ev.elapsedSeconds%60).padStart(2,"0")} · {label(ev)}</span><strong className="tabular-nums">{ev.home}:{ev.away}</strong>
      </li>)}</ol>
    </details>:null}
  </div>;
}
