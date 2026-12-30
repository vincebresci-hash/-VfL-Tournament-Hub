"use client";
import { useState, useRef } from "react";
import { updateMatchCenter } from "@/lib/db/match-center-actions";
import { MATCH_CENTER_KINDS, MATCH_CENTER_LABELS, type MatchCenterSnapshot, type MatchCenterKind, type MatchCenterSide } from "@/lib/live/smart-match-center";

export function HelperMatchCenter({initial,matchId,startedAt=null,home,away,disabled,paused=false}:{initial:MatchCenterSnapshot;matchId:string|null;startedAt?:string|null;home:string;away:string;disabled:boolean;paused?:boolean}) {
  const [snapshot,setSnapshot]=useState(initial);
  const signature=JSON.stringify(initial);
  const [previousSignature,setPreviousSignature]=useState(signature);
  if (signature!==previousSignature) {setPreviousSignature(signature);setSnapshot(initial);}
  const [open,setOpen]=useState(false);
  const [error,setError]=useState("");
  const [pending,setPending]=useState(false);
  const lock=useRef(false);
  const last=snapshot.matchId===matchId?snapshot.events.at(-1):undefined;
  async function act(op:"enable"|"disable"|"add"|"undo",kind:MatchCenterKind|null=null,side:MatchCenterSide|null=null) {
    if (lock.current||disabled||(op==="add"&&paused)) return;
    lock.current=true;setPending(true);setError("");
    try {
      const result=await updateMatchCenter(initial.fieldId,matchId,startedAt,op,op==="add"?crypto.randomUUID():op==="undo"?last?.id??null:null,kind,side);
      if(result.snapshot)setSnapshot(result.snapshot);
      else setError(result.error??"Nicht gespeichert.");
    } catch {setError("Nicht gespeichert. Bitte Ansicht aktualisieren.");}
    finally {lock.current=false;setPending(false);}
  }
  return <section className="rounded-lg border border-helper-line bg-helper-card text-helper-ink" aria-label="Optionale Spielszenen">
    <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm font-semibold" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <span>Spielszenen <span className="ml-1 text-xs font-normal opacity-75">{snapshot.enabled?"An":"Aus"}</span></span><span aria-hidden="true">{open?"−":"+"}</span>
    </button>
    {open&&<div className="space-y-3 border-t border-helper-line p-3">
      <button type="button" disabled={disabled||pending} onClick={()=>void act(snapshot.enabled?"disable":"enable")} className="min-h-11 w-full rounded-md border border-helper-line px-3 text-sm font-medium disabled:opacity-50">{snapshot.enabled?"Spielszenen ausschalten":"Spielszenen aktivieren"}</button>
      {snapshot.enabled&&matchId&&<><div className="grid grid-cols-2 gap-2">
        {(["home","away"] as const).map(side=><div key={side} className="min-w-0 space-y-1">
          <p className="truncate text-xs font-semibold" title={side==="home"?home:away}>{side==="home"?home:away}</p>
          {MATCH_CENTER_KINDS.map(kind=><button type="button" key={kind} aria-label={(side==="home"?home:away)+": "+MATCH_CENTER_LABELS[kind]} onClick={()=>void act("add",kind,side)} disabled={disabled||pending||paused} className="block min-h-11 w-full rounded-md border border-helper-line px-1 text-xs font-semibold disabled:opacity-50">{MATCH_CENTER_LABELS[kind]}</button>)}
        </div>)}
      </div>
      {last&&<button type="button" disabled={disabled||pending} onClick={()=>void act("undo")} className="min-h-11 w-full text-left text-xs underline disabled:opacity-50">Letzte Szene zurücknehmen · {MATCH_CENTER_LABELS[last.kind]}</button>}</>}
      {error&&<p role="alert" className="text-sm">{error}</p>}
      <span className="sr-only" role="status">{pending?"Speichert":last?"Letzte Szene: "+MATCH_CENTER_LABELS[last.kind]:""}</span>
    </div>}
  </section>;
}
