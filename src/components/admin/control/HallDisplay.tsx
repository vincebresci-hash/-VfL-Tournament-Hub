"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ParticipantClubLogo } from "@/components/tournaments/ParticipantClubLogo";
import { hallClock, hallFields, hallMatchClock, hallSponsorAt, hallSnapshotCredentials, type HallField, type HallProgress, type HallSponsor } from "@/lib/control/hall-display";
import { serverClockOffsetMs } from "@/lib/control/match-countdown";
import { displayPenaltyScore, displayScoreForLiveCard } from "@/lib/control/live-score-display";
import { isPublicLiveWire, type PublicLiveWireSnapshot } from "@/lib/live/public-live-wire";
import { spectatorRefreshAllowed, spectatorRetryDelay } from "@/lib/live/spectator-refresh-policy";
import { resolveLiveTeam, type LiveTeamRef } from "@/lib/live/live-standings";
import { tournamentScoringEnabled } from "@/lib/schedule/tournament-navigation";
import { formatBerlinClock } from "@/lib/schedule/datetime";

const HALL_POLL_MS = 15_000;
const STALE_MS = 75_000;
const clockLabel = (iso: string) => new Date(iso).toLocaleTimeString("de-DE", {timeZone:"Europe/Berlin"});

const PROGRESS_COLOR = { green: "#4ade80", yellow: "#ffce00", red: "#f87171" } as const;

function TimeBar({progress, label}: {progress: HallProgress; label: string}) {
  const color = PROGRESS_COLOR[progress.tone];
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100}
    aria-valuenow={Math.ceil(progress.percent)} data-hall-time-bar="main"
    data-hall-time-tone={progress.tone}
    className="h-[clamp(.8rem,2.4vh,2.8rem)] w-full shrink-0 overflow-hidden rounded-full border bg-[#25354c]"
    style={{ borderColor: progress.percent === 0 ? color : "#46566f" }}>
    <div className="h-full rounded-full transition-[width,background-color] duration-700 ease-linear motion-reduce:transition-none"
      style={{width: `${progress.percent}%`, backgroundColor: color}}/>
  </div>;
}

function SponsorSlide({slide}: {slide: HallSponsor}) {
  const {sponsor, main} = slide;
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());
  const url = sponsor.logoUrl?.trim();
  return <div data-hall-sponsor={sponsor.id} className="flex w-full min-w-0 max-w-[43vw] flex-col gap-[.6vh] md:max-w-[30vw]">
    <div className="min-w-0 text-center">
      <p className="text-[clamp(.65rem,min(1.05vw,1.8vh),1.5rem)] font-medium text-[#b8c6db]">{main ? "Präsentiert von" : "Turnierpartner"}</p>
      <p className="break-words text-[clamp(.85rem,min(1.6vw,2.6vh),2.6rem)] font-bold leading-tight text-white">{sponsor.name}</p>
    </div>
    <div className="relative flex h-[clamp(3.2rem,18vh,18rem)] w-full min-w-0 items-center justify-center overflow-hidden rounded-lg bg-white text-[#0b1321]">
      {url && !failedUrls.has(url) ? <Image key={url} src={url} alt={sponsor.name} fill
        sizes="(max-width: 767px) 43vw, 30vw" className="object-contain p-[.4vh]" unoptimized
        onError={() => setFailedUrls(old => new Set(old).add(url))}/> :
        <span className="px-2 text-center text-[clamp(.9rem,1.7vw,3rem)] font-bold leading-tight">{sponsor.name}</span>}
    </div>
  </div>;
}

function FieldTeamLogo({team}: {team: LiveTeamRef}) {
  return <ParticipantClubLogo logoUrl={team.logoUrl} clubName={team.clubName} size="lg" className="!h-[clamp(2rem,min(18vh,28cqh,22cqw),18rem)] !w-[clamp(2rem,min(18vh,28cqh,22cqw),18rem)] justify-self-center rounded-lg p-1" />;
}

function FieldTeamName({team}: {team: LiveTeamRef}) {
  return <p className="w-full min-w-0 self-start break-words text-center font-bold leading-tight text-[clamp(.82rem,min(1.95vw,5cqh),4rem)]">{team.label}</p>;
}

function NextTeamLogo({team}: {team: LiveTeamRef}) {
  const logo = team.logoUrl?.trim();
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  if (!logo || failedLogo === logo) {
    return <p className="min-w-0 break-words text-center text-[clamp(.65rem,min(1.35vw,2.4vh),2rem)] font-bold leading-tight text-white">{team.label}</p>;
  }
  return <div title={team.label} className="relative h-[clamp(2.4rem,10vh,10rem)] w-full max-w-[clamp(2.4rem,10vh,10rem)] justify-self-center overflow-hidden rounded-md bg-white">
    <Image key={logo} src={logo} alt={team.label} fill sizes="(max-width: 767px) 12vw, 7vw" className="object-contain p-[2px]" unoptimized onError={() => setFailedLogo(logo)}/>
  </div>;
}

function NextMatches({boards, teams}: {boards: readonly HallField[]; teams: Map<string,LiveTeamRef>}) {
  if (!boards.length) return null;
  return <section aria-label="Nächste Partien" className="mt-[.7vh] flex w-full min-w-0 max-w-[78vh] flex-col gap-[.45vh]">
    <h2 className="font-display text-[clamp(.8rem,min(1.65vw,2.8vh),2.4rem)] font-bold uppercase leading-tight text-[#ffce00]">Nächste Partien</h2>
    {boards.map((board,index) => {
      const match = board.nextMatch;
      const home = match && resolveLiveTeam(teams,match.homeApplicationId,match.homeExternalTeamId);
      const away = match && resolveLiveTeam(teams,match.awayApplicationId,match.awayExternalTeamId);
      return <div key={board.field.id} data-hall-next-match={match?.id ?? ""} aria-label={board.field.name} className="grid min-w-0 grid-cols-[minmax(0,.8fr)_minmax(0,1.35fr)] items-center gap-[.65vh] rounded-lg border border-[#35435a] bg-[#142033] px-[clamp(.4rem,1vh,1.2rem)] py-[.3vh]">
        <div className="min-w-0">
          <p className="font-bold uppercase leading-tight text-[clamp(.7rem,min(1.8vw,3.2vh),2.6rem)] text-white">Feld {index+1}</p>
          {match ? <p className="font-display text-[clamp(.9rem,min(2.1vw,3.6vh),3.2rem)] font-bold leading-tight tabular-nums text-[#ffce00]">{formatBerlinClock(match.scheduledAt) ?? "Termin offen"}</p> : null}
        </div>
        {match && home && away ? <div className="grid w-full min-w-0 max-w-[32vh] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-[.65vh] justify-self-center" aria-label={home.label+" gegen "+away.label}>
          <NextTeamLogo team={home}/><span className="text-[clamp(.65rem,min(1.25vw,2.3vh),2rem)] font-bold text-[#b8c6db]">VS</span><NextTeamLogo team={away}/>
        </div> : <p className="text-center text-[clamp(.65rem,min(1.05vw,1.8vh),1.6rem)] text-[#b8c6db]">Keine weitere Partie</p>}
      </div>;
    })}
  </section>;
}

function FieldCard({board, fieldNumber, teams, now, scoring}: {board: HallField; fieldNumber:number; teams: Map<string,LiveTeamRef>; now:number; scoring:boolean}) {
  const {field,match} = board;
  const live = match?.status === "live";
  const completed = match?.status === "completed";
  const clock = hallMatchClock(match, now);
  const penalty = scoring && match ? displayPenaltyScore(match) : null;
  const score = scoring && match ? displayScoreForLiveCard(match, live ? "live" : "completed").replace(/\s*:\s*/g, ":") : "VS";
  const scoreSize = score.length <= 3 ? "text-[clamp(2rem,min(32cqh,25cqw,22vh),24rem)]" : score.length <= 5 ? "text-[clamp(1.6rem,min(28cqh,18cqw,19vh),20rem)]" : "text-[clamp(1.25rem,min(24cqh,12cqw,16vh),16rem)]";
  const status = match ? completed ? "Beendet" : live ? penalty ? "Strafstoßschießen" : clock?.isPaused ? "Pause" : clock?.remainingSeconds === 0 ? "Spielende ausstehend" : "Live" : "Nächstes Spiel" : "Spielfrei";
  const home = match && resolveLiveTeam(teams,match.homeApplicationId,match.homeExternalTeamId);
  const away = match && resolveLiveTeam(teams,match.awayApplicationId,match.awayExternalTeamId);
  return <article data-hall-field={field.id} className="grid min-h-[15rem] min-w-0 grid-rows-[minmax(2rem,12%)_minmax(0,1fr)] overflow-hidden rounded-xl border-2 border-[#35435a] bg-[#142033] [container-type:size]">
    <header className="flex min-h-0 items-center justify-center bg-[#ffce00] px-3 py-1 text-center font-display text-[clamp(.9rem,min(2vw,5.1cqh),4rem)] font-bold leading-tight text-[#0b1321]">
      {field.name.trim().toLowerCase() !== ("Feld "+fieldNumber).toLowerCase() ? <span className="mr-2 shrink-0 rounded bg-[#0b1321] px-2 py-1 text-[clamp(.7rem,min(1.3vw,3.7cqh),2rem)] font-bold leading-none text-[#ffce00]">{fieldNumber}</span> : null}
      {field.name}
    </header>
    <div className="grid min-h-0 grid-rows-[auto_minmax(min-content,1fr)] items-center gap-[min(.8vh,1.5cqh)] overflow-y-auto px-[1vw] py-[min(1.2vh,2cqh)] text-center">
      <p className={live ? "font-bold text-[#ffce00] uppercase text-[clamp(.75rem,min(1.3vw,3.8cqh),1.4rem)]" : "font-semibold uppercase text-[#b8c6db] text-[clamp(.75rem,min(1.3vw,3.8cqh),1.4rem)]"}>{status}</p>
      {match && home && away ? <div data-hall-match-layout="score-between-logos" className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)_minmax(0,1fr)] grid-rows-[auto_auto] items-center gap-x-[.5vw] gap-y-[min(1.2vh,2.4cqh)]">
        <FieldTeamLogo team={home}/>
        {!live && !completed ? <p data-hall-kickoff className="min-w-0 whitespace-nowrap font-display text-[clamp(1.5rem,min(24cqh,17cqw,18vh),15rem)] font-bold leading-none tabular-nums text-white">{formatBerlinClock(match.scheduledAt) ?? "offen"}</p> :
          <p data-hall-score className={`min-w-0 whitespace-nowrap font-display ${scoreSize} font-bold leading-none tabular-nums text-white`}>{score}</p>}
        <FieldTeamLogo team={away}/>
        <FieldTeamName team={home}/>
        <div className="min-w-0 self-start text-center">
          {!live && !completed ? <p className="text-[clamp(.75rem,min(1.6vw,4cqh),2rem)] font-semibold text-[#b8c6db]">Anstoß</p> :
            penalty ? <p className="break-words text-[clamp(.7rem,min(1.5vw,4cqh),2rem)] font-bold text-[#ffce00]">{penalty}</p> : null}
        </div>
        <FieldTeamName team={away}/>
      </div> : <p className="text-center text-xl text-[#b8c6db]">Kein Spiel angesetzt</p>}
    </div>
  </article>;
}

export function HallDisplay({initial,tournamentId,serverNowIso,protectedPreview=false}: {initial:PublicLiveWireSnapshot|null;tournamentId:string;serverNowIso:string;protectedPreview?:boolean}) {
  const [snapshot,setSnapshot] = useState(initial);
  const [now,setNow] = useState(() => Date.parse(serverNowIso));
  const [problem,setProblem] = useState(initial ? "" : "Noch keine veröffentlichten Spieldaten verfügbar");
  const [fullscreen,setFullscreen] = useState(false);
  const [fullscreenError,setFullscreenError] = useState(false);
  const offset = useRef(0);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    offset.current = serverClockOffsetMs(serverNowIso,Date.now());
    const tick = () => setNow(Date.now()+offset.current);
    const first = window.setTimeout(tick,0);
    const interval = window.setInterval(tick,1000);
    return () => { window.clearTimeout(first); window.clearInterval(interval); };
  },[serverNowIso]);

  useEffect(() => {
    let disposed = false;
    let terminal = false;
    let timer: number | undefined;
    let inFlight: AbortController | null = null;
    let last = Date.now();
    let nextRetry = 0;
    let failures = 0;
    const schedule = (delay = HALL_POLL_MS + Math.floor(Math.random()*2500)) => {
      window.clearTimeout(timer);
      if (disposed || terminal || document.visibilityState !== "visible" || !navigator.onLine) return;
      timer = window.setTimeout(() => void poll(), Math.min(2_147_000_000,Math.max(delay,nextRetry-Date.now(),0)));
    };
    const poll = async () => {
      if (disposed || terminal || inFlight) return;
      if (!spectatorRefreshAllowed(Date.now(),last,document.visibilityState==="visible",navigator.onLine) || Date.now()<nextRetry) { schedule(); return; }
      const controller = new AbortController();
      inFlight = controller;
      last = Date.now();
      const timeout = window.setTimeout(() => controller.abort(),18_000);
      let retryAfter: string|null = null;
      try {
        const response = await fetch("/live/snapshot/"+encodeURIComponent(tournamentId), {method:"GET",headers:{Accept:"application/json"},credentials:hallSnapshotCredentials(protectedPreview),signal:controller.signal});
        retryAfter = response.headers.get("Retry-After");
        if (response.status===404 || response.status===410) {
          terminal = true;
          if (!disposed) {setSnapshot(null);setProblem("Live-Anzeige nicht veröffentlicht oder nicht mehr verfügbar. Seite bei Bedarf neu öffnen.");}
          return;
        }
        if (!response.ok) throw new Error("snapshot unavailable");
        const next: unknown = await response.json();
        if (!isPublicLiveWire(next) || next.data.primary?.id!==tournamentId) throw new Error("invalid snapshot");
        if (disposed) return;
        const date = Date.parse(response.headers.get("Date") ?? "");
        const age = Math.max(0,Number(response.headers.get("Age") ?? 0)||0);
        if (Number.isFinite(date)) offset.current = date + age*1000 - Date.now();
        setSnapshot(old => !old || Date.parse(next.generatedAt)>=Date.parse(old.generatedAt) ? next : old);
        failures=0; nextRetry=0; setProblem("");
      } catch {
        if (disposed) return;
        failures++;
        nextRetry=Date.now()+spectatorRetryDelay(failures,retryAfter,Date.now());
        setProblem("Verbindung gestört – letzter Datenstand");
      } finally {
        window.clearTimeout(timeout);
        inFlight=null;
        if (!disposed) schedule();
      }
    };
    const visibility = () => {
      window.clearTimeout(timer);
      if (document.visibilityState==="visible" && navigator.onLine) schedule(1000);
    };
    const offline = () => {window.clearTimeout(timer);setProblem("Offline – letzter Datenstand");};
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("online",visibility);
    window.addEventListener("offline",offline);
    if (!navigator.onLine) { timer=window.setTimeout(offline,0); } else schedule();
    return () => {disposed=true;window.clearTimeout(timer);inFlight?.abort();document.removeEventListener("visibilitychange",visibility);window.removeEventListener("online",visibility);window.removeEventListener("offline",offline);};
  },[tournamentId,protectedPreview]);

  useEffect(() => {
    const changed = () => setFullscreen(document.fullscreenElement === container.current);
    document.addEventListener("fullscreenchange",changed);
    return () => document.removeEventListener("fullscreenchange",changed);
  },[]);

  const data = snapshot?.data;
  const stage = data?.stage;
  const teams = useMemo(() => new Map(data?.teamMapEntries ?? []),[data?.teamMapEntries]);
  const boards = useMemo(() => hallFields(stage?.fields ?? [],stage?.matches ?? []),[stage]);
  const scoring = !!data?.primary && tournamentScoringEnabled({competitionFormat:data.league.competitionFormat,ageGroup:data.primary.ageGroup,playFormat:data.primary.playFormat});
  const stale = !!problem || !!snapshot && now-Date.parse(snapshot.generatedAt)>STALE_MS;
  const time = hallClock(boards,now);
  const sponsorSlide = hallSponsorAt(snapshot?.sponsors, now - Date.parse(serverNowIso));
  const count = Math.max(1,boards.length);
  const columns = count===1 ? "grid-cols-1" : count===2 ? "grid-cols-1 sm:grid-cols-2" : count===3 ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

  return <div ref={container} data-hall-display="true" className="fixed inset-0 z-[1000] flex flex-col overflow-y-auto bg-[#0b1321] px-[2vw] py-[2vh] text-white">
    <header className="grid shrink-0 grid-cols-2 items-start gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      <div className="order-1 min-w-0">
        <p className="text-sm font-bold tracking-widest text-[#ffce00] uppercase">VfL Tournament Hub</p>
        <h1 className="mt-1 font-display text-[clamp(1rem,min(2.1vw,3.8vh),2.5rem)] font-bold leading-tight">{data?.primary?.name ?? "Hallenanzeige"}</h1>
        <NextMatches boards={boards} teams={teams}/>
      </div>
      <div className="order-3 col-span-2 self-center text-center md:order-2 md:col-span-1">
        <p data-hall-clock-label className="mx-auto max-w-[80vw] md:max-w-[35vw] text-[clamp(.75rem,1.6vw,1.8rem)] font-bold text-[#b8c6db]">{stale && time.label!=="Uhrzeit" ? "Restzeit nicht aktuell" : time.label}</p>
        <p data-hall-main-clock className="font-display text-[clamp(3.2rem,min(11vw,22vh),26rem)] font-bold leading-[.9] tabular-nums text-[#ffce00]">{stale && time.label!=="Uhrzeit" ? "–:–" : time.value}</p>
      </div>
      <div className="order-2 flex min-w-0 flex-col items-end gap-[.6vh] md:order-3">
        <button type="button" className="rounded border border-[#50617a] px-3 py-2 text-sm font-semibold hover:bg-[#26354b] focus-visible:outline-2 focus-visible:outline-[#ffce00]" onClick={async () => {
          try { if (document.fullscreenElement === container.current) await document.exitFullscreen(); else if(container.current?.requestFullscreen) await container.current.requestFullscreen(); else setFullscreenError(true); }
          catch {setFullscreenError(true);}
        }}>{fullscreen ? "Vollbild verlassen" : "Vollbild"}</button>
        {fullscreenError ? <p className="text-right text-xs text-[#b8c6db]">Vollbild im Browser: F11</p> : null}
        {sponsorSlide ? <SponsorSlide slide={sponsorSlide}/> : null}
      </div>
    </header>
    {!stale && time.progress ? <div className="mt-[1.4vh] shrink-0"><TimeBar progress={time.progress} label={time.label + " · verbleibende Spielzeit"}/></div> : null}
    {stale ? <p role="status" className="mt-3 rounded bg-[#6b4100] px-3 py-2 text-center text-sm font-bold text-white">{problem || "Datenstand verzögert"} · Ergebnisse können abweichen.</p> : null}
    <section aria-label="Spielfelder" className={`mt-[2vh] grid min-h-fit flex-1 gap-[1.4vw] md:min-h-0 ${columns}`}>
      {boards.map((board,index) => <FieldCard key={board.field.id} board={board} fieldNumber={index+1} teams={teams} now={now} scoring={scoring}/>)}
      {!boards.length ? <div className="flex items-center justify-center text-xl text-[#b8c6db]">Keine veröffentlichten Spielfelder verfügbar.</div> : null}
    </section>
    <footer className="mt-[1vh] flex shrink-0 items-center justify-between text-[clamp(.7rem,1vw,1.1rem)] text-[#b8c6db]">
      <span>{boards.filter(b=>b.match?.status==="live").length} Live-Spiele</span>
      <span>{snapshot ? "Datenstand "+clockLabel(snapshot.generatedAt)+" Uhr" : "Kein Datenstand"}</span>
    </footer>
  </div>;
}
