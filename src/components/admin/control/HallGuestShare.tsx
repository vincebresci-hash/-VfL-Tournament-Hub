"use client";
import { useState } from "react";

export function HallGuestShare({relativePath}:{relativePath:string}){
  const [feedback,setFeedback]=useState("");
  async function copy(){
    try{
      await navigator.clipboard.writeText(new URL(relativePath,window.location.origin).href);
      setFeedback("Hallenlink kopiert.");
    }catch{setFeedback("Kopieren nicht möglich. Bitte den Link per Rechtsklick kopieren.");}
  }
  return <div className="grid gap-3">
    <button type="button" className="min-h-12 bg-brand-yellow px-5 font-semibold text-navy" onClick={()=>void copy()}>Hallenlink kopieren</button>
    <a href={relativePath} target="_blank" rel="noopener noreferrer" className="min-h-12 border border-line px-5 py-3 text-center font-semibold">Hallenanzeige ohne Anmeldung öffnen ↗</a>
    {feedback&&<p role="status">{feedback}</p>}
  </div>;
}
