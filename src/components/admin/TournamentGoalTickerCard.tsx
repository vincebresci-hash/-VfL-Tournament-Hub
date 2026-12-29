"use client";
import {useState,useTransition} from "react";
import {saveGoalTickerSettings} from "@/lib/db/goal-ticker-actions";
import type {GoalTickerSettings,GoalSponsorMode} from "@/lib/live/goal-ticker";
import type {TournamentSponsorAssignment} from "@/types/partner";
export function TournamentGoalTickerCard({tournamentId,initial,assignments}:{tournamentId:string;initial:GoalTickerSettings|null;assignments:TournamentSponsorAssignment[]}) {
  const [settings,setSettings]=useState(initial);
  const [pending,startTransition]=useTransition();
  const [message,setMessage]=useState("");
  const sponsors=assignments.filter(a=>a.showLive&&a.partner.isActive);
  const main=sponsors.find(a=>a.role==="main");
  return <section className="space-y-4 rounded-xl border border-line bg-white p-5 text-ink">
    <h2 className="font-display text-2xl font-bold">Live-Ticker &amp; Toranimation</h2>
    {!settings?<p className="text-sm text-muted">Auf dieser Umgebung noch nicht verfügbar.</p>:<>
      <label className="flex gap-2"><input type="checkbox" checked={settings.animation} onChange={e=>setSettings({...settings,animation:e.target.checked})}/> Toranimation</label>
      <label className="flex gap-2"><input type="checkbox" checked={settings.history} onChange={e=>setSettings({...settings,history:e.target.checked})}/> Aufklappbarer Torverlauf</label>
      <label className="block font-semibold">Tor-Sponsor<select value={settings.sponsor_mode} className="mt-1 block w-full rounded border border-line p-2" onChange={e=>setSettings({...settings,sponsor_mode:e.target.value as GoalSponsorMode,sponsor_ids:[]})}>
        <option value="main">Automatisch: Hauptsponsor {main?`· ${main.partner.name}`:""}</option><option value="fixed">Ein Sponsor</option><option value="rotate">Sponsoren abwechseln</option><option value="none">Ohne Sponsor</option>
      </select></label>
      {settings.sponsor_mode==="fixed"||settings.sponsor_mode==="rotate"?<div className="space-y-2">{sponsors.map(a=><label key={a.partner.id} className="flex gap-2"><input type={settings.sponsor_mode==="fixed"?"radio":"checkbox"} name="goal-sponsor" checked={settings.sponsor_ids.includes(a.partner.id)} onChange={e=>setSettings({...settings,sponsor_ids:settings.sponsor_mode==="fixed"?[a.partner.id]:e.target.checked?[...settings.sponsor_ids,a.partner.id]:settings.sponsor_ids.filter(id=>id!==a.partner.id)})}/>{a.partner.name}</label>)}</div>:null}
      <p className="text-sm text-muted">Feldhelfer können die Anzeige für ihre freigegebenen Felder ausschalten. Spielstände, Spielzeiten und Aktualisierungsintervalle bleiben unverändert.</p>
      <button type="button" disabled={pending} className="rounded bg-brand-yellow px-4 py-3 font-semibold text-navy" onClick={()=>startTransition(async()=>{const result=await saveGoalTickerSettings(tournamentId,settings);setMessage(result.error??"Gespeichert.");})}>Einstellungen speichern</button>
      {message?<p role="status" className="text-sm">{message}</p>:null}
    </>}
  </section>;
}
