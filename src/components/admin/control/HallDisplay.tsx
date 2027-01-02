"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import styles from "./HallDisplay.module.css";
import { ParticipantClubLogo } from "@/components/tournaments/ParticipantClubLogo";
import { hallClock, hallFields, hallMatchClock, hallSponsorAt, hallGoalAnnouncements, hallNextTeamBadges, mergeHallGoalWindows, type HallGoalWindow, type HallGoal, type HallField, type HallProgress, type HallSponsor } from "@/lib/control/hall-display";
import { serverClockOffsetMs } from "@/lib/control/match-countdown";
import { displayPenaltyScore, displayScoreForLiveCard } from "@/lib/control/live-score-display";
import { asHallGoalFeed, mergeHallUpdate, hallRetryDelay, hallRetryAfterMs, hallRequestTimeout, hallFeedHealth, HALL_POLL_MS, HALL_METADATA_MS, type HallSnapshot } from "@/lib/control/hall-feed";
import { resolveLiveTeam, type LiveTeamRef } from "@/lib/live/live-standings";
import { hallTableGroups, hallTableVisible, type HallTableGroup, type HallTableRow } from "@/lib/control/hall-standings";
import { formatBerlinClock } from "@/lib/schedule/datetime";

const clockLabel = (iso: string) => new Date(iso).toLocaleTimeString("de-DE", {timeZone:"Europe/Berlin"});

const PROGRESS_COLOR = { green: "#4ade80", yellow: "#ffce00", red: "#f87171" } as const;

function TimeBar({progress, label}: {progress: HallProgress; label: string}) {
  const color = PROGRESS_COLOR[progress.tone];
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100}
    aria-valuenow={Math.ceil(progress.percent)} data-hall-time-bar="main"
    data-hall-time-tone={progress.tone}
    className={styles.timeBar}
    style={{ borderColor: progress.percent === 0 ? color : "#46566f" }}>
    <div className={styles.timeFill}
      style={{width: `${progress.percent}%`, backgroundColor: color}}/>
  </div>;
}

function SponsorSlide({slide}: {slide: HallSponsor}) {
  const {sponsor, main} = slide;
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());
  const url = sponsor.logoUrl?.trim();
  return <div data-hall-sponsor={sponsor.id} className={styles.sponsor}>
    <div className={styles.sponsorHeading}>
      <p className={styles.sponsorLabel}>{main ? "Präsentiert von" : "Turnierpartner"}</p>
      <p className={styles.sponsorName}>{sponsor.name}</p>
    </div>
    <div className={styles.sponsorTile}>
      {url && !failedUrls.has(url) ? <Image key={url} src={url} alt={sponsor.name} fill
        sizes="(max-width: 767px) 43vw, 30vw" className={styles.sponsorImage} unoptimized
        onError={() => setFailedUrls(old => new Set(old).add(url))}/> :
        <span className={styles.sponsorFallback}>{sponsor.name}</span>}
    </div>
  </div>;
}

function FieldTeamLogo({team}: {team: LiveTeamRef}) {
  return <ParticipantClubLogo logoUrl={team.logoUrl} clubName={team.clubName} size="lg" className={styles.fieldLogo} />;
}

function FieldTeamName({team}: {team: LiveTeamRef}) {
  return <p className={styles.fieldTeamName}>{team.label}</p>;
}

function NextTeamLogo({team, badge}: {team: LiveTeamRef; badge?: string | null}) {
  const logo = team.logoUrl?.trim();
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  if (!logo || failedLogo === logo || badge === null) {
    return <p className={styles.nextFallback}>{team.label}</p>;
  }
  return <div title={team.label} className={styles.nextLogo}>
    <Image key={logo} src={logo} alt={team.label} fill sizes="(max-width: 767px) 12vw, 7vw" className={styles.nextImage} unoptimized onError={() => setFailedLogo(logo)}/>
    {badge ? <span data-hall-team-number={badge} aria-hidden="true" className={styles.nextBadge}>{badge}</span> : null}
  </div>;
}

function NextMatches({boards, teams}: {boards: readonly HallField[]; teams: Map<string,LiveTeamRef>}) {
  const badges = hallNextTeamBadges(teams.values());
  if (!boards.length) return null;
  return <section aria-label="Nächste Partien" className={styles.nextMatches}>
    <h2 className={styles.nextHeading}>Nächste Partien</h2>
    {boards.map((board,index) => {
      const match = board.nextMatch;
      const home = match && resolveLiveTeam(teams,match.homeApplicationId,match.homeExternalTeamId);
      const away = match && resolveLiveTeam(teams,match.awayApplicationId,match.awayExternalTeamId);
      return <div key={board.field.id} data-hall-next-match={match?.id ?? ""} aria-label={board.field.name} className={styles.nextRow}>
        <div className={styles.minWidth}>
          <p className={styles.nextField}>Feld {index+1}</p>
          {match ? <p className={styles.nextKickoff}>{formatBerlinClock(match.scheduledAt) ?? "Termin offen"}</p> : null}
        </div>
        {match && home && away ? <div className={styles.nextPair} aria-label={home.label+" gegen "+away.label}>
          <NextTeamLogo team={home} badge={badges.get(home.id)}/><span className={styles.nextVs}>VS</span><NextTeamLogo team={away} badge={badges.get(away.id)}/>
        </div> : <p className={styles.nextEmpty}>Keine weitere Partie</p>}
      </div>;
    })}
  </section>;
}

function GoalHighlight({goal}: {goal: HallGoal}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const sponsor = goal.sponsor;
  const logo = sponsor?.logoUrl?.trim();
  return <div role="status" aria-label="Tor!" data-hall-goal-banner={goal.eventId} className={styles.goalStrip}>
    <strong className={styles.goalTitle}>TOR!</strong>
    {sponsor ? <div data-hall-goal-sponsor={sponsor.id} className={styles.goalSponsor} title={"Tor präsentiert von " + sponsor.name}>
      {logo && failedSrc !== logo ? <Image src={logo} alt={"Tor präsentiert von " + sponsor.name} fill sizes="15vw" className={styles.goalSponsorImage} unoptimized onError={() => setFailedSrc(logo)}/> :
        <span className={styles.goalSponsorName}>{sponsor.name}</span>}
    </div> : null}
  </div>;
}

function FieldCard({board, fieldNumber, teams, now, scoring, announcement}: {board: HallField; fieldNumber:number; teams: Map<string,LiveTeamRef>; now:number; scoring:boolean; announcement?: HallGoal}) {
  const {field,match} = board;
  const live = match?.status === "live";
  const completed = match?.status === "completed";
  const clock = hallMatchClock(match, now);
  const penalty = scoring && match ? displayPenaltyScore(match) : null;
  const score = scoring && match ? displayScoreForLiveCard(match, live ? "live" : "completed").replace(/\s*:\s*/g, ":") : "VS";
  const scoreSize = score.length <= 3 ? styles.scoreLarge : score.length <= 5 ? styles.scoreMedium : styles.scoreSmall;
  const status = match ? completed ? "Beendet" : live ? penalty ? "Strafstoßschießen" : clock?.isPaused ? "Pause" : clock?.remainingSeconds === 0 ? "Spielende ausstehend" : "Live" : "Nächstes Spiel" : "Spielfrei";
  const home = match && resolveLiveTeam(teams,match.homeApplicationId,match.homeExternalTeamId);
  const away = match && resolveLiveTeam(teams,match.awayApplicationId,match.awayExternalTeamId);
  const goal = scoring && live && match && announcement && announcement.matchId === match.id && announcement.home === match.liveHomeScore && announcement.away === match.liveAwayScore ? announcement : null;
  return <article data-hall-field={field.id} data-hall-goal-active={goal ? "true" : undefined} className={styles.fieldCard}>
    <header className={styles.fieldHeading}>
      {field.name.trim().toLowerCase() !== ("Feld "+fieldNumber).toLowerCase() ? <span className={styles.fieldNumber}>{fieldNumber}</span> : null}
      <span className={styles.fieldTitle}>{field.name}</span>
    </header>
    <div className={goal ? `${styles.fieldBody} ${styles.goalBody}` : styles.fieldBody}>
      {goal ? <GoalHighlight key={goal.eventId} goal={goal}/> : <p className={live ? `${styles.fieldStatus} ${styles.liveStatus}` : styles.fieldStatus}>{status}</p>}
      {match && home && away ? <div data-hall-match-layout="score-between-logos" className={styles.fieldMatch}>
        <FieldTeamLogo team={home}/>
        {!live && !completed ? <p data-hall-kickoff className={styles.fieldKickoff}>{formatBerlinClock(match.scheduledAt)?.replace(/\s+Uhr$/i, "") ?? "offen"}</p> :
          <p data-hall-score className={`${styles.fieldScore} ${scoreSize}`}>{score}</p>}
        <FieldTeamLogo team={away}/>
        <FieldTeamName team={home}/>
        <div className={styles.fieldDetails}>
          {!live && !completed ? <p className={styles.kickoffLabel}>Anstoß</p> :
            penalty ? <p className={styles.penalty}>{penalty}</p> : null}
        </div>
        <FieldTeamName team={away}/>
      </div> : <p className={styles.fieldEmpty}>Kein Spiel angesetzt</p>}
    </div>
  </article>;
}

function HallTableRows({rows}: {rows: HallTableRow[]}) {
  return <table className={styles.standingsTable}>
    <thead><tr><th scope="col">Pl.</th><th scope="col">Mannschaft</th><th scope="col">Sp.</th><th scope="col">Tore</th><th scope="col">TD</th><th scope="col">Pkt.</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.applicationId} data-hall-qualification={row.qualification}>
      <td>{row.rank}</td><td><div className={styles.standingTeam}>
        <ParticipantClubLogo logoUrl={row.team.logoUrl} clubName={row.team.clubName} size="lg" className={styles.standingLogo}/>
        <span>{row.team.label}</span>
      </div></td><td>{row.played}</td><td>{row.goalsFor}:{row.goalsAgainst}</td><td>{row.goalDiff>0?"+":""}{row.goalDiff}</td><td className={styles.standingPoints}>{row.points}</td>
    </tr>)}</tbody>
  </table>;
}

function HallTable({groups}: {groups: HallTableGroup[]}) {
  return <section aria-label="Aktueller Tabellenstand" data-hall-standings className={styles.standings}>
    {groups.map(group => {
      const split = group.rows.length > 10 ? Math.ceil(group.rows.length/2) : group.rows.length;
      return <div key={group.name} className={styles.standingsGroup}>
        <div className={styles.standingsHeading}><h2>{group.name} · {group.leagueComplete ? "Abschlusstabelle" : "Tabelle"}</h2>
          {group.qualificationLabel ? <p>{group.qualificationLabel}</p> : null}
        </div>
        <div className={styles.tableColumns} data-hall-table-columns={split < group.rows.length ? "2" : "1"}>
          <HallTableRows rows={group.rows.slice(0,split)}/>
          {split < group.rows.length ? <HallTableRows rows={group.rows.slice(split)}/> : null}
        </div>
      </div>;
    })}
  </section>;
}

export function HallDisplay({initial,tournamentId,serverNowIso,guest=false}: {initial:HallSnapshot|null;tournamentId:string;serverNowIso:string;guest?:boolean}) {
  const [feed,setFeed] = useState<{snapshot: HallSnapshot | null; goals: HallGoalWindow[]}>({snapshot:initial,goals:[]});
  const {snapshot,goals} = feed;
  const latest = useRef(initial);
  const [now,setNow] = useState(() => Date.parse(serverNowIso));
  const [problem,setProblem] = useState(initial ? "" : "Spieldaten werden geladen");
  const [autoTable,setAutoTable] = useState(true);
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
    let lastMetadata = initial ? Date.now() : 0;
    let nextRetry = 0;
    let serverRetryUntil = 0;
    let failures = 0;
    const schedule = (delay = HALL_POLL_MS + Math.floor(Math.random()*350)) => {
      window.clearTimeout(timer);
      if (disposed || terminal || document.visibilityState !== "visible" || !navigator.onLine) return;
      timer = window.setTimeout(() => void poll(), Math.min(2_147_000_000,Math.max(delay,nextRetry-Date.now(),last+HALL_POLL_MS-Date.now(),0)));
    };
    const poll = async () => {
      if (disposed || terminal || inFlight) return;
      if (document.visibilityState !== "visible" || !navigator.onLine || Date.now()<nextRetry || Date.now()<last+HALL_POLL_MS) { schedule(); return; }
      const controller = new AbortController();
      inFlight = controller;
      last = Date.now();
      const full = !latest.current || last-lastMetadata >= HALL_METADATA_MS;
      // A failed slow metadata refresh must not cause repeated full reads
      // or hold up subsequent lightweight score updates.
      if (full && latest.current) lastMetadata=last;
      const timeout = window.setTimeout(() => controller.abort(),hallRequestTimeout(full,!!latest.current));
      let retryAfter: string|null = null;
      let rateLimited = false;
      try {
        const endpoint = guest ? "/hallenanzeige/"+encodeURIComponent(tournamentId)+"/daten" : "/admin/turniere/"+encodeURIComponent(tournamentId)+"/hallenanzeige/daten";
        const response = await fetch(endpoint+(full?"?voll=1":""), {method:"GET",headers:{Accept:"application/json"},credentials:"same-origin",cache:"no-store",signal:controller.signal});
        retryAfter = response.headers.get("Retry-After");
        rateLimited = response.status === 429;
        if ((response.redirected && new URL(response.url).pathname.startsWith("/admin/login")) ||
            response.status===401 || response.status===403 || response.status===404) {
          terminal = true;
          if (!disposed) {latest.current=null;setFeed({snapshot:null,goals:[]});setProblem("Zugang oder Turnier nicht verfügbar. Bitte Hallenanzeige erneut öffnen.");}
          return;
        }
        if (!response.ok) throw new Error("hall feed unavailable");
        const incoming: unknown = await response.json();
        const previous = latest.current;
        const next = mergeHallUpdate(previous,incoming,tournamentId);
        if (!next || next === previous) throw new Error("invalid or stale hall feed");
        if (disposed) return;
        const date = Date.parse(response.headers.get("Date") ?? "");
        if (Number.isFinite(date)) offset.current = date - Date.now();
        const receivedAt = Date.now()+offset.current;
        latest.current=next;
        if(full) lastMetadata=Date.now();
        const events=hallGoalAnnouncements(asHallGoalFeed(previous),asHallGoalFeed(next)!,receivedAt);
        const observedAt = performance.now();
        setFeed(old=>({snapshot:next,goals:mergeHallGoalWindows(old.goals,events,observedAt)}));
        failures=0; nextRetry=0; serverRetryUntil=0; setProblem("");
      } catch {
        if (disposed) return;
        const failedAt = Date.now();
        // Keep server-imposed limits across network disconnect/reconnect.
        serverRetryUntil = Math.max(serverRetryUntil, failedAt + hallRetryAfterMs(retryAfter,failedAt),
          rateLimited ? failedAt + 5_000 : 0);
        if (!navigator.onLine) { setProblem("Offline – letzter Datenstand"); return; }
        failures++;
        nextRetry=Math.max(serverRetryUntil,failedAt+hallRetryDelay(failures,retryAfter,failedAt,rateLimited));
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
    const online = () => {
      // Reconnect promptly instead of waiting out an old network backoff.
      // Do not bypass Retry-After or the minimum poll interval.
      failures=0;
      nextRetry=serverRetryUntil;
      visibility();
    };
    const offline = () => {
      if (terminal || disposed) return;
      window.clearTimeout(timer);
      inFlight?.abort();
      setProblem("Offline – letzter Datenstand");
    };
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("online",online);
    window.addEventListener("offline",offline);
    if (!navigator.onLine) { timer=window.setTimeout(offline,0); } else schedule();
    return () => {disposed=true;window.clearTimeout(timer);inFlight?.abort();document.removeEventListener("visibilitychange",visibility);window.removeEventListener("online",online);window.removeEventListener("offline",offline);};
  },[tournamentId,initial,guest]);

  useEffect(() => {
    if (!goals.length) return;
    const nextExpiry = Math.min(...goals.map(goal=>goal.expiresAt));
    const expiry = window.setTimeout(() => {
      const observedAt = performance.now();
      setFeed(old => {
        const active=mergeHallGoalWindows(old.goals,[],observedAt);
        return active===old.goals ? old : {...old,goals:active};
      });
    },Math.max(1,Math.ceil(nextExpiry-performance.now())));
    return () => window.clearTimeout(expiry);
  },[goals]);

  useEffect(() => {
    const changed = () => setFullscreen(document.fullscreenElement === container.current);
    document.addEventListener("fullscreenchange",changed);
    return () => document.removeEventListener("fullscreenchange",changed);
  },[]);

  const metadata = snapshot?.metadata;
  const teams = useMemo(() => new Map(metadata?.teamMapEntries ?? []),[metadata?.teamMapEntries]);
  const boards = useMemo(() => hallFields(metadata?.fields ?? [],snapshot?.matches ?? []),[metadata?.fields,snapshot?.matches]);
  const scoring = !!snapshot?.scoring;
  const health = hallFeedHealth(snapshot?.generatedAt ?? null,now,!!problem);
  const stale = health === "expired" || health === "missing";
  const delayed = health === "delayed";
  const offline = problem.startsWith("Offline");
  const showWarning = stale || delayed || offline;
  const time = hallClock(boards,now);
  const estimated = !stale && health !== "fresh" && time.label !== "Uhrzeit";
  const mainClockLabel = time.label === "Uhrzeit" ? time.label : stale ? "Restzeit nicht aktuell" :
    estimated ? time.label + " · geschätzt" : time.label;
  const sponsorSlide = hallSponsorAt(metadata?.sponsors, now - Date.parse(serverNowIso));
  const count = Math.max(1,boards.length);
  const standings = useMemo(() => hallTableGroups(snapshot),[snapshot]);
  const showTable = standings.length > 0 && hallTableVisible(snapshot, now, autoTable, showWarning, standings);


  return <div ref={container} data-hall-display="true" data-hall-feed-health={health} className={styles.display}>
    <header className={styles.header}>
      <div className={styles.upcomingColumn}>
        <p className={styles.brand}>VfL Tournament Hub</p>
        <h1 className={styles.tournamentName}>{snapshot?.tournamentName ?? "Hallenanzeige"}</h1>
        <NextMatches boards={boards} teams={teams}/>
      </div>
      <div className={styles.clock}>
        <p data-hall-clock-label className={styles.clockLabel}>{mainClockLabel}</p>
        <p data-hall-main-clock data-hall-clock-estimated={estimated ? "true" : undefined} data-hall-final-thirty={!stale && time.finalThirty ? "true" : undefined} className={`${styles.mainClock} ${time.label === "Uhrzeit" ? styles.wallClock : ""} ${!stale && time.finalThirty ? styles.mainClockUrgent : ""}`}>{stale && time.label!=="Uhrzeit" ? "–:–" : time.value}</p>
      </div>
      <div className={styles.sponsorColumn}>
        <div className={styles.hallActions}>
          {scoring ? <button type="button" className={styles.fullscreen} aria-pressed={autoTable} onClick={()=>setAutoTable(v=>!v)}>Tabelle automatisch: {autoTable?"An":"Aus"}</button> : null}
          <button type="button" className={styles.fullscreen} onClick={async () => {
          try { if (document.fullscreenElement === container.current) await document.exitFullscreen(); else if(container.current?.requestFullscreen) await container.current.requestFullscreen(); else setFullscreenError(true); }
          catch {setFullscreenError(true);}
        }}>{fullscreen ? "Vollbild verlassen" : "Vollbild"}</button>
        </div>
        {fullscreenError ? <p className={styles.fullscreenError}>Vollbild im Browser: F11</p> : null}
        {sponsorSlide ? <SponsorSlide slide={sponsorSlide}/> : null}
      </div>
    </header>
    {!stale && time.progress ? <div className={styles.timeBarWrap}><TimeBar progress={time.progress} label={mainClockLabel + " · verbleibende Spielzeit"}/></div> : null}
    {showWarning ? <p role="status" className={styles.warning}>{problem || "Datenstand verzögert"} · Ergebnisse können abweichen.</p> : null}
    {showTable ? <HallTable groups={standings}/> : <section aria-label="Spielfelder" data-hall-count={count} className={styles.fields}>
      {boards.map((board,index) => <FieldCard key={board.field.id} board={board} fieldNumber={index+1} teams={teams} now={now} scoring={scoring} announcement={stale || delayed || problem ? undefined : goals.find(goal => goal.fieldId === board.field.id)}/>)}
      {!boards.length ? <div className={styles.fieldEmptyGrid}>Keine Spielfelder verfügbar.</div> : null}
    </section>}
    <footer className={styles.footer}>
      <span>{boards.filter(b=>b.match?.status==="live").length} Live-Spiele</span>
      <span>{snapshot ? (health === "recovering" && !offline ? "Abruf verzögert · " : "") + "Datenstand "+clockLabel(snapshot.generatedAt)+" Uhr" : "Kein Datenstand"}</span>
    </footer>
  </div>;
}


