"use client";
import { useEffect, useRef, useState } from "react";

export function HallGuestExchange({tournamentId}:{tournamentId:string}) {
  const started=useRef(false);
  const [message,setMessage]=useState("Hallenlink wird geprüft …");
  useEffect(()=>{
    if(started.current)return;
    started.current=true;
    const token=window.location.hash.slice(1);
    // Fragment is never sent with the original GET, nor repeated on polling.
    window.history.replaceState(null,"",window.location.pathname);
    if(!/^v1\.\d{10}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/.test(token)){
      window.setTimeout(() => setMessage("Kein gültiger Hallenlink. Bitte den Link der Turnierleitung erneut öffnen."),0);
      return;
    }
    const path="/hallenanzeige/"+encodeURIComponent(tournamentId);
    void (async()=>{
      try{
        const response=await fetch(path+"/session",{method:"POST",headers:{"Content-Type":"text/plain"},
          body:token,credentials:"same-origin",cache:"no-store"});
        if(!response.ok) throw new Error("invalid access");
        window.location.replace(path);
      }catch{setMessage("Hallenlink ungültig, abgelaufen oder Verbindung gestört. Bitte den Link erneut öffnen.");}
    })();
  },[tournamentId]);
  return <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 px-6">
    <h1 className="font-display text-4xl font-bold">Hallenanzeige</h1>
    <p role="status">{message}</p>
  </main>;
}
