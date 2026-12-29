"use client";

import { useEffect, useState, useTransition } from "react";
import { saveHelperBambiniSponsor, presentHelperBambiniSponsor } from "@/lib/db/bambini-sponsor-actions";
import type { BambiniSponsorSettings } from "@/lib/live/bambini-sponsor";
import type { TournamentSponsors, PublicPartner } from "@/types/partner";

export function HelperBambiniSponsorButton({ fieldId, initial, sponsors }: {
  fieldId: string; initial: BambiniSponsorSettings; sponsors: TournamentSponsors;
}) {
  const [open,setOpen]=useState(false);
  const [saved,setSaved]=useState(initial);
  const [draft,setDraft]=useState(initial);
  const [message,setMessage]=useState("");
  const [pending,startTransition]=useTransition();
  const [cooldown,setCooldown]=useState(0);
  const waiting=cooldown>0;
  useEffect(()=>{
    if(!waiting)return;
    const timer=window.setInterval(()=>setCooldown(v=>Math.max(0,v-1)),1000);
    return ()=>window.clearInterval(timer);
  },[waiting]);
  const partners=[sponsors.mainSponsor,...sponsors.partners].filter((p):p is PublicPartner=>!!p);
  const hasSponsor = saved.sponsorId ? partners.some(p=>p.id===saved.sponsorId) : Boolean(sponsors.mainSponsor);
  const dirty = saved.enabled!==draft.enabled || saved.autoStart!==draft.autoStart || saved.autoHalf!==draft.autoHalf ||
    saved.autoBreak!==draft.autoBreak || saved.sponsorId!==draft.sponsorId;
  return <div className="mb-3 w-full sm:max-w-sm" data-helper-bambini-sponsor>
    <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}
      className="flex min-h-14 w-full items-center justify-between rounded-xl bg-navy px-4 py-3 text-left font-semibold text-white">
      Sponsorenanimation <span className="text-sm">{saved.enabled?"An":"Aus"} · {open?"−":"+"}</span>
    </button>
    {open?<div className="mt-2 space-y-3 rounded-xl border border-helper-line bg-helper-card p-4 text-helper-ink">
      {([
        ["enabled","Sponsorenanimation aktiv"],
        ["autoStart","Automatisch beim Anpfiff"],
        ["autoHalf","Automatisch zur Spielhälfte"],
        ["autoBreak","Automatisch in der Spielpause"],
      ] as const).map(([key,label])=><label key={key} className="flex min-h-10 items-center justify-between gap-3 text-sm font-semibold">
        {label}<input type="checkbox" checked={draft[key]} disabled={pending||(key!=="enabled"&&!draft.enabled)}
          className="h-5 w-5 shrink-0 accent-brand-yellow" onChange={event=>setDraft(old=>({...old,[key]:event.target.checked}))}/>
      </label>)}
      <label className="block text-sm font-semibold">Sponsor
        <select value={draft.sponsorId??"main"} disabled={pending||!draft.enabled} onChange={event=>setDraft(old=>({...old,sponsorId:event.target.value==="main"?null:event.target.value}))}
          className="mt-1 block w-full rounded border border-helper-line bg-helper-card p-2 text-helper-ink">
          <option value="main">Hauptsponsor {sponsors.mainSponsor?.name??"(nicht zugeordnet)"}</option>
          {partners.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <button type="button" disabled={pending||!dirty} className="min-h-11 w-full rounded-lg border border-helper-line px-3 py-2 font-semibold disabled:opacity-50"
        onClick={()=>startTransition(async()=>{
          const result=await saveHelperBambiniSponsor(fieldId,draft);
          setMessage(result.error??"Gespeichert.");
          if(!result.error)setSaved(draft);
        })}>Speichern</button>
      <button type="button" disabled={pending||dirty||!saved.enabled||!hasSponsor||waiting} data-helper-bambini-present
        className="min-h-11 w-full rounded-lg bg-brand-yellow px-3 py-2 font-bold text-navy disabled:opacity-50"
        onClick={()=>startTransition(async()=>{
          const result=await presentHelperBambiniSponsor(fieldId);
          setMessage(result.error??"Einblendung erfasst. Sie erscheint mit dem nächsten Live-Datenstand (verzögert).");
          if(!result.error)setCooldown(15);
        })}>{waiting?`Erneut in ${cooldown} Sek.`:"Sponsor präsentieren"}</button>
      <p className="text-xs leading-5 text-helper-muted">Nur für dieses Feld. Manueller Aufruf mit dem vorhandenen Live-Datenstand; 15 Sekunden Wiederholungssperre.</p>
      {message?<p role="status" className="text-sm">{message}</p>:null}
    </div>:null}
  </div>;
}
