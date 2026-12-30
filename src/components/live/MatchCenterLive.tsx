import { MATCH_CENTER_LABELS, matchCenterTrend, type MatchCenterSnapshot } from "@/lib/live/smart-match-center";

export function MatchCenterLive({snapshot,home,away,nowIso,paused}:{snapshot:MatchCenterSnapshot;home:string;away:string;nowIso:string;paused:boolean}) {
  if (!snapshot.enabled || !snapshot.events.length) return null;
  const trend=matchCenterTrend(snapshot.events,Date.parse(nowIso));
  return <div className="mt-2 rounded-lg border border-current/15 px-3 py-2 text-left text-xs">
    <div className="flex flex-wrap items-baseline justify-between gap-1">
      <span className="font-semibold">Spielverlauf</span>
      <span className="opacity-75">{paused?"Pausiert":trend.count<2?"Noch wenig erfasst":trend.side===null?"Ausgeglichen":(trend.side==="home"?home:away)+" mit mehr erfassten Aktionen"}</span>
    </div>
    {!paused&&trend.count>=2&&<div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-current/10" aria-hidden="true"><div className="bg-blue-500" style={{width:trend.homeShare+"%"}}/><div className="flex-1 bg-amber-500"/></div>}
    <details className="mt-2">
      <summary className="cursor-pointer opacity-80">Letzte Spielszenen</summary>
      <ul className="mt-2 space-y-1">{snapshot.events.slice(-5).reverse().map(e=><li key={e.id} className="flex flex-wrap justify-between gap-x-2"><span>{e.side==="home"?home:away}</span><span>{MATCH_CENTER_LABELS[e.kind]}</span></li>)}</ul>
      <p className="mt-2 opacity-70">Manuell erfasst, keine vollständige Spielstatistik.</p>
    </details>
  </div>;
}
