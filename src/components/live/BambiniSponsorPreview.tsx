"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import styles from "./GoalTickerBanner.module.css";
import {
  advanceDemoField, createDemoField, DEMO_MATCH_SECONDS, manualWaitSeconds,
  nextDemoMatch, presentSponsor, updateSponsorSettings, visibleSponsor,
  type DemoField, type SponsorMode, type SponsorSettings,
} from "@/lib/live/bambini-sponsor-preview-model";

const SPONSORS = {
  schuler: { name: "Küchen Schuler", logo: null },
  jako: { name: "JAKO", logo: "https://www.new-gen.shop/media/codazon_cache/brand/400x400/codazon/brand/jako.png" },
  attinger: { name: "Attinger", logo: "https://attinger-raumausstattung.de/wp-content/uploads/2018/11/AT-Logo-Neu-1.png" },
} as const;
const TEAMS = [
  ["VfL Kirchheim", "TSV Eningen"],
  ["SC Altbach", "TSV Jesingen"],
  ["TSV Holzmaden", "VfR Süssen"],
] as const;
const button = "min-h-11 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue disabled:cursor-not-allowed disabled:opacity-50";
const yellow = "min-h-11 rounded-lg bg-brand-yellow px-4 py-2.5 font-bold text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue disabled:cursor-not-allowed disabled:opacity-50";

function clock(seconds: number) {
  return Math.floor(seconds / 60).toString().padStart(2, "0") + ":" + (seconds % 60).toString().padStart(2, "0");
}

function SponsorArtwork({ name, logo }: { name: string; logo: string | null }) {
  const [failed, setFailed] = useState(false);
  return logo && !failed ? (
    <Image unoptimized src={logo} alt={name} width={220} height={56}
      className="h-14 w-full max-w-[220px] object-contain" onError={() => setFailed(true)} />
  ) : (
    <strong className="font-display text-xl font-bold break-words text-navy">{name}</strong>
  );
}

function PublicField({ field, index, now }: { field: DemoField; index: number; now: number }) {
  const banner = visibleSponsor(field, now);
  const sponsor = banner ? SPONSORS[banner.sponsorId] : null;
  const teams = TEAMS[(index + field.matchNumber - 1) % TEAMS.length];
  const remaining = DEMO_MATCH_SECONDS - field.elapsed;
  return (
    <article data-demo-public-field={field.id} className="min-w-0 border-2 border-navy bg-white p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="bg-brand-yellow px-3 py-1.5 font-bold text-navy">{field.phase === "playing" ? "LIVE" : "PAUSE"}</span>
        <span className="font-semibold uppercase text-muted">Feld {index + 1} · Bambini</span>
      </div>
      <div className="my-4 flex items-center justify-between gap-2 text-center">
        <strong className="min-w-0 flex-1 break-words text-sm text-navy">{teams[0]}</strong>
        <span className="text-xs font-semibold text-muted">VS</span>
        <strong className="min-w-0 flex-1 break-words text-sm text-navy">{teams[1]}</strong>
      </div>
      <p className="text-center font-display text-3xl font-bold tabular-nums text-navy">{clock(remaining)}</p>
      <p className="text-center text-xs uppercase text-muted">{field.phase === "break" ? "Spielpause" : "Restzeit"}</p>
      <div className="mx-auto mt-3 h-1.5 w-4/5 overflow-hidden bg-surface">
        <div className="h-full bg-brand-yellow transition-[width]" style={{ width: (field.elapsed / DEMO_MATCH_SECONDS * 100) + "%" }} />
      </div>
      {banner && sponsor ? (
        <div key={banner.trigger + "-" + banner.startsAt} role="status" data-bambini-sponsor-banner={banner.trigger}
          className={styles.entrance + " mt-4 min-w-0 rounded-xl border-2 border-[#d6a600] bg-brand-yellow p-3 text-center text-navy"}>
          <p className="font-display text-3xl font-bold leading-none">{banner.trigger === "kickoff" ? "ANPFIFF!" : banner.trigger === "break" ? "SPIELPAUSE" : "SPIELSPASS PUR!"}</p>
          <div className="mx-auto mt-3 flex w-full max-w-[16rem] min-w-0 flex-col items-center gap-1 rounded-lg bg-white px-3 py-2">
            <span className="text-[11px] font-semibold tracking-wide">Präsentiert von</span>
            <SponsorArtwork key={banner.sponsorId} {...sponsor} />
          </div>
        </div>
      ) : null}
    </article>
  );
}

export function BambiniSponsorPreview({ serverNowIso }: { serverNowIso: string }) {
  const [fields, setFields] = useState(() => [1, 2, 3].map(n => createDemoField("field-" + n, Date.parse(serverNowIso))));
  const [selected, setSelected] = useState("field-1");
  const [panel, setPanel] = useState(false);
  const [now, setNow] = useState(() => Date.parse(serverNowIso));
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      setFields(old => old.map(field => advanceDemoField(field, 1, current)));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);
  const field = fields.find(f => f.id === selected)!;
  const index = fields.indexOf(field);
  const remaining = manualWaitSeconds(field, now);
  const sponsorName = SPONSORS[field.settings.sponsor === "main" ? "schuler" : field.settings.sponsor].name;
  const change = (fn: (value: DemoField, current: number) => DemoField) => {
    const current = Date.now();
    setNow(current);
    setFields(old => old.map(value => value.id === selected ? fn(value, current) : value));
  };
  const configure = (patch: Partial<SponsorSettings>) => change(value => updateSponsorSettings(value, patch));
  return (
    <main id="inhalt" className="min-h-screen bg-background pb-10">
      <header className="bg-navy text-white">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
          <h1 className="font-display text-3xl font-bold uppercase">Bambini · Sponsorenanimation</h1>
          <p className="mt-1 text-sm text-white/75">Designvorschau · fiktive Teams und Sponsor-Zuordnung · keine echten Spiel- oder Einstellungsänderungen.</p>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-6 px-3 py-5 sm:px-6">
        <section aria-label="Öffentliche Live-Ansicht">
          <h2 className="mb-3 font-display text-xl font-bold uppercase text-navy">Live-Ansicht · 3 Spielfelder</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {fields.map((value, i) => <PublicField key={value.id} field={value} index={i} now={now} />)}
          </div>
        </section>

        <section aria-label="Helfer-Link Vorschau" className="mx-auto max-w-xl rounded-2xl border border-[#263448] bg-[#0b1220] p-4 text-white shadow-sm sm:p-5">
          <label className="block text-xs font-semibold uppercase tracking-wide text-[#a8b0bd]" htmlFor="demo-field-select">Mein Spielfeld</label>
          <select id="demo-field-select" value={selected} onChange={event => { setSelected(event.target.value); setPanel(false); }}
            className="mt-1 w-full rounded-lg border border-[#334155] bg-[#141f30] p-3 font-semibold text-white">
            {fields.map((value, i) => <option key={value.id} value={value.id}>Feld {i + 1}</option>)}
          </select>
          <div className="mt-3 rounded-xl border border-[#334155] p-3">
            <p className="font-display text-2xl font-bold">FELD {index + 1}</p>
            <p className="mt-1 text-sm text-[#a8b0bd]">{field.phase === "playing" ? "Spiel läuft" : field.phase === "paused" ? "Unterbrochen" : "Spielpause"} · {clock(DEMO_MATCH_SECONDS - field.elapsed)}</p>
          </div>
          <button type="button" aria-expanded={panel} onClick={() => setPanel(!panel)}
            className="mt-3 flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-[#334155] bg-[#141f30] px-4 py-3 text-left">
            <span><strong className="block">Sponsorenanimation</strong><span className="block text-xs text-[#a8b0bd]">{field.settings.enabled ? "Aktiv" : "Deaktiviert"} · {sponsorName}</span></span>
            <span aria-hidden>{panel ? "⌃" : "›"}</span>
          </button>
          {panel ? (
            <div className="mt-3 space-y-3 rounded-xl border border-[#334155] bg-[#141f30] p-3" data-demo-sponsor-settings>
              {([
                ["enabled", "Sponsorenanimation aktiv"],
                ["autoStart", "Automatisch beim Anpfiff"],
                ["autoHalf", "Automatisch zur Spielhälfte"],
                ["autoBreak", "Automatisch in der Spielpause"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex min-h-10 items-center justify-between gap-2 border-b border-[#334155] pb-2 text-sm">
                  {label}
                  <input type="checkbox" className="h-5 w-5 shrink-0 accent-yellow-400" checked={field.settings[key]}
                    disabled={key !== "enabled" && !field.settings.enabled} onChange={event => configure({ [key]: event.target.checked })} />
                </label>
              ))}
              <label className="block text-sm">Sponsor
                <select value={field.settings.sponsor} disabled={!field.settings.enabled} onChange={event => configure({ sponsor: event.target.value as SponsorMode })}
                  className="mt-1 w-full rounded-lg border border-[#334155] bg-[#0b1220] p-2.5 text-white disabled:opacity-50">
                  <option value="main">Hauptsponsor · Küchen Schuler</option>
                  <option value="jako">JAKO (Beispiel)</option>
                  <option value="attinger">Attinger (Beispiel)</option>
                </select>
              </label>
              <button type="button" className={yellow + " w-full"} data-demo-manual-sponsor
                disabled={!field.settings.enabled || remaining > 0} onClick={() => change(presentSponsor)}>
                {remaining > 0 ? "Erneut präsentieren in " + remaining + " Sek." : "Sponsor präsentieren"}
              </button>
              <button type="button" className="w-full rounded-lg border border-[#334155] p-2 text-sm font-semibold" onClick={() => setPanel(false)}>Zur Feldsteuerung</button>
            </div>
          ) : null}
          <div className="mt-4 border-t border-[#334155] pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#a8b0bd]">Nur Teststeuerung</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" className={button} disabled={field.phase !== "playing" || field.elapsed >= DEMO_MATCH_SECONDS / 2}
                onClick={() => change((value, current) => advanceDemoField(value, DEMO_MATCH_SECONDS / 2 - value.elapsed, current))}>Zur Spielhälfte</button>
              <button type="button" className={button} disabled={field.phase !== "playing"}
                onClick={() => change((value, current) => advanceDemoField(value, DEMO_MATCH_SECONDS - value.elapsed, current))}>Spiel beenden</button>
              <button type="button" className={button} disabled={field.phase === "break"}
                onClick={() => change(value => ({ ...value, phase: value.phase === "playing" ? "paused" : "playing" }))}>{field.phase === "paused" ? "Fortsetzen" : "Unterbrechen"}</button>
              <button type="button" className={button} onClick={() => change(nextDemoMatch)}>Neues Testspiel starten</button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
