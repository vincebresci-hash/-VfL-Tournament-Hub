"use client";
import { useState, useTransition } from "react";
import { saveHelperGoalTickerField } from "@/lib/db/goal-ticker-actions";
import type { GoalSponsorMode } from "@/lib/live/goal-ticker";
import type { TournamentSponsors, PublicPartner } from "@/types/partner";
export function HelperGoalTickerButton({fieldId,enabled:initialEnabled,mode:initialMode,sponsorIds:initialIds,sponsors}:{
  fieldId:string;enabled:boolean;mode:GoalSponsorMode|null;sponsorIds:string[];sponsors:TournamentSponsors;
}) {
  const [open,setOpen]=useState(false);
  const [savedEnabled,setSavedEnabled]=useState(initialEnabled);
  const [enabled,setEnabled]=useState(initialEnabled);
  const [mode,setMode]=useState(initialMode);
  const [ids,setIds]=useState(initialIds);
  const [message,setMessage]=useState("");
  const [pending,startTransition]=useTransition();
  const partners=[sponsors.mainSponsor,...sponsors.partners].filter((p):p is PublicPartner=>!!p);
  return <div className="mb-3 w-full sm:max-w-sm">
    <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)} className="flex min-h-14 w-full items-center justify-between rounded-xl bg-navy px-4 py-3 text-left font-semibold text-white" data-helper-goal-ticker-button>Live-Ticker <span className="text-sm">{savedEnabled?"An":"Aus"} · {open?"−":"+"}</span></button>
    {open?<div className="mt-2 space-y-3 rounded-xl border border-line bg-white p-4 text-ink">
      <label className="flex items-center gap-3 font-semibold"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Live-Ticker für dieses Feld</label>
      <label className="block text-sm font-semibold">Tor-Sponsor<select className="mt-1 block w-full rounded border border-line p-2" value={mode??"inherit"} onChange={e=>{setMode(e.target.value==="inherit"?null:e.target.value as GoalSponsorMode);setIds([]);}}>
        <option value="inherit">Turnierstandard</option><option value="main">Hauptsponsor {sponsors.mainSponsor?.name??""}</option><option value="fixed">Ein Sponsor</option><option value="rotate">Sponsoren abwechseln</option><option value="none">Ohne Sponsor</option>
      </select></label>
      {mode==="fixed"||mode==="rotate"?<div className="space-y-2">{partners.map(p=><label key={p.id} className="flex gap-2 text-sm"><input type={mode==="fixed"?"radio":"checkbox"} name={`field-goal-sponsor-${fieldId}`} checked={ids.includes(p.id)} onChange={e=>setIds(mode==="fixed"?[p.id]:e.target.checked?[...ids,p.id]:ids.filter(id=>id!==p.id))}/>{p.name}</label>)}</div>:null}
      <p className="text-sm text-muted">Tore weiterhin mit +1 erfassen. Änderungen gelten nur für dieses Feld.</p>
      <button type="button" disabled={pending} className="rounded bg-brand-yellow px-4 py-2 font-semibold text-navy" onClick={()=>startTransition(async()=>{const result=await saveHelperGoalTickerField(fieldId,enabled,mode,ids);setMessage(result.error??"Gespeichert.");if(!result.error)setSavedEnabled(enabled);})}>Speichern</button>
      {message?<p role="status" className="text-sm">{message}</p>:null}
    </div>:null}
  </div>;
}
