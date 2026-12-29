"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { LiveMatchCard } from "@/components/live/LiveMatchCard";
import { HelperTableLink } from "@/components/helper/HelperTableLink";
import {
  appendPreviewGoal,
  previewClockText,
  previewGoalSponsor,
  previewScore,
  previewTickerVisibility,
  type PreviewGoal,
  type PreviewSide,
  type PreviewSponsorMode,
} from "@/lib/live/goal-preview-model";
import type { LiveTeamRef } from "@/lib/live/live-standings";
import type { TournamentMatchRecord } from "@/types/schedule";

// Existing public partner logos, copied as fixed demo fixtures. The preview
// does NOT load any partner records or use the real admin save actions.
const SPONSORS = [
  { id: "ksk", name: "Kreissparkasse Esslingen-Nürtingen", logo: "https://vfl-kirchheim-fussball.de/wp-content/uploads/2022/07/kreissparkasseLOGO-300x113.png" },
  { id: "attinger", name: "Attinger Raumausstattung & Wohndesign", logo: "https://attinger-raumausstattung.de/wp-content/uploads/2018/11/AT-Logo-Neu-1.png" },
  { id: "jako", name: "JAKO", logo: "https://www.new-gen.shop/media/codazon_cache/brand/400x400/codazon/brand/jako.png" },
  { id: "intersport", name: "Intersport Räpple", logo: "https://vfl-kirchheim-fussball.de/wp-content/uploads/2022/07/intersport-2.png" },
] as const;
type Sponsor = (typeof SPONSORS)[number];
const HOME: LiveTeamRef = { id: "demo-home", label: "FC Eichenberg", clubName: "FC Eichenberg", teamName: "", logoUrl: null };
const AWAY: LiveTeamRef = { id: "demo-away", label: "SV Sonnenfeld", clubName: "SV Sonnenfeld", teamName: "", logoUrl: null };
const teamLabel = (side: PreviewSide) => side === "home" ? HOME.label : AWAY.label;

function SponsorLogo({ sponsor, compact = false }: { sponsor: Sponsor; compact?: boolean }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return failedSrc === sponsor.logo ? (
    <span className="text-center text-[13px] font-bold text-ink">{sponsor.name}</span>
  ) : (
    <Image
      src={sponsor.logo}
      alt={sponsor.name}
      width={220}
      height={75}
      unoptimized
      className={compact ? "h-9 w-full max-w-[130px] object-contain" : "h-12 w-full max-w-[190px] object-contain sm:h-14"}
      onError={() => setFailedSrc(sponsor.logo)}
    />
  );
}

function GoalBanner({ goal }: { goal: PreviewGoal }) {
  const sponsor = SPONSORS.find((item) => item.id === goal.sponsorId);
  return (
    <div role="status" data-preview-goal-banner className="mt-4 overflow-hidden border border-line bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 border-l-4 border-brand-yellow bg-navy px-3 py-2.5 text-white sm:px-4">
        <div className="min-w-0">
          <span className="font-display text-2xl font-bold tracking-wider text-brand-yellow uppercase motion-safe:animate-pulse">⚽ Tor!</span>
          <p className="text-sm font-semibold leading-snug">{teamLabel(goal.side)}</p>
        </div>
        <p className="shrink-0 font-display text-3xl font-bold tabular-nums">{goal.score.home}:{goal.score.away}</p>
      </div>
      {sponsor ? (
        <div className="flex flex-col items-center gap-1 px-3 py-2.5">
          <p className="text-[10px] font-semibold tracking-[0.12em] text-muted uppercase">Tor präsentiert von</p>
          <SponsorLogo key={sponsor.id} sponsor={sponsor} />
        </div>
      ) : null}
    </div>
  );
}

function GoalHistory({ goals, ended }: { goals: readonly PreviewGoal[]; ended: boolean }) {
  return (
    <details className="mt-4 border-t border-line pt-2" data-preview-goal-history>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-navy [&::-webkit-details-marker]:hidden">
        <span>Spielverlauf <span className="ml-1 text-xs font-normal text-muted">· {goals.length} {goals.length === 1 ? "Tor" : "Tore"}</span></span>
        <span aria-hidden className="text-muted">⌄</span>
      </summary>
      <ol className="divide-y divide-line border-t border-line text-sm">
        {ended ? <li className="py-2 font-semibold">Abpfiff</li> : null}
        {[...goals].reverse().map((goal) => (
          <li key={goal.id} className="flex items-center gap-2 py-2.5">
            <time className="w-12 shrink-0 text-xs tabular-nums text-muted">{previewClockText(goal.elapsedSeconds)}</time>
            <span aria-hidden>⚽</span>
            <span className="min-w-0 flex-1 leading-snug">{teamLabel(goal.side)}</span>
            <strong className="shrink-0 tabular-nums">{goal.score.home}:{goal.score.away}</strong>
          </li>
        ))}
        <li className="flex gap-2 py-2.5 text-muted"><span className="w-12 text-xs tabular-nums">00:00</span><span>▶ Anpfiff</span></li>
      </ol>
    </details>
  );
}

const buttonBase = "min-h-11 rounded-sm border px-3 py-2 text-sm font-semibold text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue disabled:cursor-not-allowed disabled:opacity-45";
const controlClass = buttonBase + " border-line bg-white";
const primaryClass = buttonBase + " border-brand-yellow bg-brand-yellow";

export function GoalSponsorPreview({ serverNowIso }: { serverNowIso: string }) {
  const [enabled, setEnabled] = useState(true);
  const [history, setHistory] = useState(true);
  const [mode, setMode] = useState<PreviewSponsorMode>("main");
  const [mainSponsorId, setMainSponsorId] = useState<string>("ksk");
  const [fieldTickerEnabled, setFieldTickerEnabled] = useState(true);
  const [tickerPanelOpen, setTickerPanelOpen] = useState(false);
  const [fixed, setFixed] = useState<string>("ksk");
  const [rotation, setRotation] = useState<string[]>(["ksk", "attinger"]);
  const [duration, setDuration] = useState(8);
  const [goals, setGoals] = useState<PreviewGoal[]>([]);
  const [flash, setFlash] = useState<PreviewGoal | null>(null);
  const [ended, setEnded] = useState(false);
  const [matchSeq, setMatchSeq] = useState(0);
  const [clock, setClock] = useState({ startedAt: new Date(Date.parse(serverNowIso) - 90_000).toISOString(), serverNow: serverNowIso });
  const sequence = useRef(0);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearFlash = () => {
    if (timeout.current !== null) clearTimeout(timeout.current);
    timeout.current = null;
    setFlash(null);
  };
  useEffect(() => () => { if (timeout.current !== null) clearTimeout(timeout.current); }, []);
  const score = previewScore(goals);
  const nextSponsorId = previewGoalSponsor(mode, mode === "rotate" ? rotation : [fixed], goals.length, mainSponsorId || null);
  const ticker = previewTickerVisibility(enabled, history, fieldTickerEnabled);
  const fieldTickerAvailable = ticker.available;
  const fieldTickerActive = ticker.active;
  const nextSponsor = SPONSORS.find((sponsor) => sponsor.id === nextSponsorId);

  const simulateGoal = (side: PreviewSide) => {
    if (ended) return;
    const updated = appendPreviewGoal(goals, side, (Date.now() - Date.parse(clock.startedAt)) / 1000, nextSponsorId, ++sequence.current);
    setGoals(updated);
    clearFlash();
    if (ticker.animation) {
      setFlash(updated.at(-1) ?? null);
      timeout.current = setTimeout(() => { setFlash(null); timeout.current = null; }, duration * 1000);
    }
  };
  const reset = () => {
    const now = new Date();
    clearFlash();
    setGoals([]);
    setEnded(false);
    setMatchSeq((current) => current + 1);
    setClock({ startedAt: now.toISOString(), serverNow: now.toISOString() });
  };

  const match: TournamentMatchRecord = {
    id: "goal-demo-" + matchSeq, tournamentId: "demo", groupId: "demo-group", fieldId: "demo-field",
    homeApplicationId: HOME.id, awayApplicationId: AWAY.id, scheduledAt: clock.startedAt, durationMinutes: 9,
    homeScore: ended ? score.home : null, awayScore: ended ? score.away : null,
    liveHomeScore: score.home, liveAwayScore: score.away,
    status: ended ? "completed" : "live", phase: "group", sortOrder: 1, round: null,
    nextMatchId: null, nextMatchSlot: null, loserNextMatchId: null, loserNextMatchSlot: null,
    decidedBy: "regular", homePenalties: null, awayPenalties: null,
    actualStartedAt: clock.startedAt, pauseTotalSeconds: 0,
  };

  return (
    <main id="inhalt" className="min-h-screen bg-background">
      <header className="bg-navy text-white">
        <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-7">
          <p className="font-semibold tracking-[0.14em] text-brand-yellow uppercase text-xs">VfL Tournament Hub · Designvorschau</p>
          <h1 className="mt-1 font-display text-3xl font-bold uppercase sm:text-4xl">Toranimation & Spielverlauf</h1>
          <p className="mt-1 text-sm leading-6 text-white/75">Fiktives Spiel · nur Simulation · keine Spiel- oder Einstellungsänderungen.</p>
        </div>
      </header>
      <div className="mx-auto grid max-w-5xl gap-5 px-3 py-5 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-6">
        <section className="min-w-0" aria-label="Live-Ansicht Vorschau">
          <h2 className="mb-2 font-display text-xl font-bold uppercase">Live-Ansicht</h2>
          <LiveMatchCard
            match={match} home={HOME} away={AWAY} variant={ended ? "completed" : "live"}
            fieldLabel="Feld 1" groupOrRoundLabel="Gruppenphase" featured
            serverNowIso={clock.serverNow}
            eventContent={<>
              {flash && ticker.animation && !ended ? <GoalBanner key={flash.id} goal={flash} /> : null}
              {ticker.history ? <GoalHistory goals={goals} ended={ended} /> : null}
            </>}
          />
          <section aria-label="Helfer-Link Vorschau" className="mt-5">
            <h2 className="mb-2 font-display text-xl font-bold uppercase">Helfer-Link · Vorschau</h2>
            <div className="rounded-xl border border-helper-line bg-helper-card p-3 sm:p-4">
              {tickerPanelOpen ? (
                <div data-preview-helper-ticker-settings>
                  <button type="button" className={controlClass} onClick={() => setTickerPanelOpen(false)}>← Feldsteuerung</button>
                  <h3 className="mt-4 font-display text-xl font-bold uppercase">Live-Ticker · Feld 1</h3>
                  <label className="mt-3 flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3 font-semibold">
                    <span>Live-Ticker für mein Feld <span className="mt-0.5 block text-xs font-normal text-muted">{fieldTickerActive ? "Aktiv" : "Deaktiviert"}</span></span>
                    <input type="checkbox" checked={fieldTickerActive} disabled={!fieldTickerAvailable}
                      className="h-5 w-5 shrink-0 accent-navy"
                      onChange={(event) => { setFieldTickerEnabled(event.target.checked); if (!event.target.checked) clearFlash(); }} />
                  </label>
                  <p className="mt-2 text-xs leading-5 text-muted">
                    {fieldTickerAvailable ? "Toranimation und Spielverlauf können für dieses Feld ausgeblendet werden. Die Ergebniserfassung und der Spielplan bleiben unverändert." : "Der Admin hat Toranimation und Spielverlauf deaktiviert."}
                  </p>
                  <p className="mt-3 border-t border-line pt-3 text-xs leading-5 text-muted">Sponsor: {enabled ? (nextSponsor?.name ?? "Ohne Sponsor") : "Toranimation deaktiviert"} · vom Admin festgelegt.</p>
                  <button type="button" className={primaryClass + " mt-3 w-full"} onClick={() => setTickerPanelOpen(false)}>Zur Feldsteuerung</button>
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-0 sm:flex-row sm:gap-2">
                    <HelperTableLink href="/helper/tabellen-vorschau?zustand=laufend" />
                    <button type="button" data-preview-helper-ticker-link aria-expanded={false}
                      onClick={() => setTickerPanelOpen(true)}
                      className="mb-3 inline-flex min-h-14 w-full items-center gap-3 rounded-xl bg-navy px-4 py-3.5 text-left text-white shadow-sm transition-colors hover:bg-navy-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue sm:max-w-sm">
                      <span aria-hidden className="text-xl">⚽</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold leading-5">Live-Ticker</span>
                        <span className="block text-xs leading-5 text-white/75">{fieldTickerActive ? "Aktiv · Einstellungen" : "Deaktiviert · Einstellungen"}</span>
                      </span>
                      <span aria-hidden className="text-xl">›</span>
                    </button>
                  </div>
                  <div className="border-t border-line pt-3">
                    <h3 className="font-display text-lg font-bold uppercase">Feld 1 · Spiel simulieren</h3>
                    <p className="mt-1 text-xs text-muted">Die bestehenden Tor- und Ergebnisbuttons bleiben unverändert.</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button type="button" className={primaryClass} onClick={() => simulateGoal("home")} disabled={ended}>+ Tor Heim<br/><span className="font-normal text-xs">{HOME.label}</span></button>
                      <button type="button" className={primaryClass} onClick={() => simulateGoal("away")} disabled={ended}>+ Tor Gast<br/><span className="font-normal text-xs">{AWAY.label}</span></button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" className={controlClass} disabled={!goals.length || ended} onClick={() => { clearFlash(); setGoals((current) => current.slice(0, -1)); }}>Letztes Tor zurücknehmen</button>
                      <button type="button" className={controlClass} disabled={ended} onClick={() => { clearFlash(); setEnded(true); }}>Abpfiff</button>
                      <button type="button" className={controlClass} onClick={reset}>Neues Testspiel</button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        </section>

        <section className="min-w-0" aria-label="Sponsoreneinstellungen Vorschau">
          <h2 className="mb-2 font-display text-xl font-bold uppercase">Live-Sponsoring · Einstellungen</h2>
          <div className="space-y-4 border border-line bg-white p-3 sm:p-5">
            <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-semibold"><span>Toranimation aktivieren</span><input type="checkbox" checked={enabled} onChange={(event) => { setEnabled(event.target.checked); if (!event.target.checked) clearFlash(); }} className="h-5 w-5 shrink-0 accent-navy" /></label>
            <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-t border-line pt-3 font-semibold"><span>Spielverlauf anzeigen</span><input type="checkbox" checked={history} onChange={(event) => setHistory(event.target.checked)} className="h-5 w-5 shrink-0 accent-navy" /></label>
            <div className="border-t border-line pt-3">
              <label className="block text-sm font-semibold">Turnierhauptsponsor (Testauswahl)
                <select value={mainSponsorId} onChange={(event) => { setMainSponsorId(event.target.value); clearFlash(); }} className="mt-1 min-h-11 w-full rounded-sm border border-line bg-white p-2 text-sm font-normal">
                  <option value="">Kein Hauptsponsor</option>
                  {SPONSORS.map((sponsor) => <option key={sponsor.id} value={sponsor.id}>{sponsor.name}</option>)}
                </select>
              </label>
              <p className="mt-1 text-xs text-muted">Simuliert die bereits vorhandene Hauptsponsor-Einstellung eines Turniers.</p>
            </div>
            <fieldset disabled={!enabled} className="space-y-2 border-t border-line pt-3 disabled:opacity-50">
              <legend className="sr-only">Tor-Sponsor</legend>
              <p className="font-semibold">Tor-Sponsor</p>
              <div className="space-y-2">
                {([["main", "Hauptsponsor automatisch übernehmen (Standard)"], ["fixed", "Anderen Sponsor auswählen"], ["rotate", "Wechselnde Sponsoren"], ["none", "Ohne Sponsor"]] as const).map(([value,label]) => (
                  <label key={value} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
                    <input type="radio" name="sponsorMode" checked={mode === value} onChange={() => { setMode(value); clearFlash(); }} className="h-4 w-4 accent-navy" /> {label}
                  </label>
                ))}
              </div>
              {mode === "main" && !mainSponsorId ? <p className="text-xs text-muted">Kein Hauptsponsor hinterlegt – die Toranimation erscheint ohne Sponsorlogo.</p> : null}
              {mode === "fixed" ? (
                <label className="block text-sm font-semibold">Sponsor auswählen
                  <select value={fixed} onChange={(event) => { setFixed(event.target.value); clearFlash(); }} className="mt-1 min-h-11 w-full rounded-sm border border-line bg-white p-2 text-sm font-normal">
                    {SPONSORS.map((sponsor) => <option key={sponsor.id} value={sponsor.id}>{sponsor.name}</option>)}
                  </select>
                </label>
              ) : null}
              {mode === "rotate" ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium">Partner für die Rotation auswählen</p>
                  {SPONSORS.map((sponsor) => <label key={sponsor.id} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={rotation.includes(sponsor.id)} onChange={(event) => {
                      setRotation((current) => event.target.checked ? [...current, sponsor.id] : current.filter((id) => id !== sponsor.id)); clearFlash();
                    }} className="h-4 w-4 shrink-0 accent-navy" /> {sponsor.name}
                  </label>)}
                  {!rotation.length ? <p className="text-xs text-muted">Kein Partner ausgewählt – Tore werden ohne Logo angezeigt.</p> : null}
                </div>
              ) : null}
              {nextSponsor ? (
                <div className="flex items-center gap-3 border border-line bg-surface p-2.5">
                  <div className="flex w-28 shrink-0 items-center justify-center bg-white p-1"><SponsorLogo key={nextSponsor.id} sponsor={nextSponsor} compact /></div>
                  <span className="min-w-0 text-xs leading-snug text-muted">Sponsor beim nächsten Tor <strong className="block text-ink">{nextSponsor.name}</strong></span>
                </div>
              ) : null}
              <label className="block pt-2 text-sm font-semibold">Anzeigedauer
                <select value={duration} onChange={(event) => { setDuration(Number(event.target.value)); clearFlash(); }} className="mt-1 min-h-11 w-full rounded-sm border border-line bg-white p-2 text-sm font-normal">
                  {[5, 8, 10].map((seconds) => <option key={seconds} value={seconds}>{seconds} Sekunden</option>)}
                </select>
              </label>
            </fieldset>
            <p className="border-t border-line pt-3 text-xs leading-5 text-muted">Standardmäßig folgt der Tor-Sponsor automatisch dem Turnierhauptsponsor. Eine abweichende Auswahl bleibt möglich. Alle Einstellungen gelten nur in dieser Vorschau.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
