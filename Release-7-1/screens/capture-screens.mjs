/**
 * Release 7.1 Phase F — screenshot capture (LOCAL ONLY, synthetic data).
 *
 *   node Release-7-1/screens/capture-screens.mjs
 *
 * What it does:
 *  1. Writes a TEMPORARY harness route `src/app/r71-preview/page.tsx` that
 *     renders the REAL Release 7.1 components (TournamentControlHq,
 *     HelperFieldBoard, LiveMatchCard) with the deterministic CL 18-team /
 *     3-field snapshot from `release-7-1-cl-sim-checks.ts`. The harness is
 *     deleted again in `finally` and is never committed.
 *  2. Starts `next dev` on http://localhost:3000 with PLACEHOLDER Supabase
 *     env (no network to any Supabase project, nothing is written anywhere).
 *  3. Captures the real route `/helper` plus the harness views at
 *     desktop / tablet / mobile with Playwright Chromium.
 *
 * Honest limits (also in ABNAHME.md): the authenticated admin route
 * `/admin/turniere/[id]/steuerung`, `/helper/feld/[fieldId]` (needs a valid
 * helper session) and `/live/[publicId]` need a Supabase stack (Docker). They
 * are therefore shown through the real components with synthetic data, NOT as
 * real routes against a database.
 */
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "Release-7-1", "screens");
const HARNESS_DIR = path.join(ROOT, "src", "app", "r71-preview");
const HARNESS_FILE = path.join(HARNESS_DIR, "page.tsx");
const PORT = 3000;
const BASE = `http://localhost:${PORT}`;

const VIEWPORTS = [
  { name: "320", width: 320, height: 720 },
  { name: "360", width: 360, height: 800 },
  { name: "390", width: 390, height: 844 },
  { name: "430", width: 430, height: 932 },
  { name: "768", width: 768, height: 1024 },
  { name: "1024", width: 1024, height: 768 },
  { name: "1440", width: 1440, height: 900 },
  { name: "1920", width: 1920, height: 1080 },
];

const HARNESS = `// TEMPORARY Release 7.1F screenshot harness — never commit.
import { buildControlHqModel } from "@/lib/control/control-hq-model";
import { buildCl18MidTournamentSnapshot } from "@/lib/control/release-7-1-cl-sim-checks";
import { TournamentControlHq } from "@/components/admin/control/TournamentControlHq";
import { HelperFieldBoard } from "@/components/helper/HelperFieldBoard";
import { LiveMatchCard } from "@/components/live/LiveMatchCard";
import { KnockoutBracketToggle } from "@/components/tournaments/KnockoutBracketToggle";
import { buildLiveKnockoutViews } from "@/lib/live/build-live-knockout-views";
import { buildLiveQualificationModel } from "@/lib/live/live-qualification";
import type { HelperFieldView, HelperMatchView } from "@/lib/db/helper-field-queries";
import type { TournamentMatchRecord } from "@/types/schedule";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ view?: string }> };

function shiftIso(iso: string | null | undefined, shiftMs: number) {
  if (!iso) return iso ?? null;
  return new Date(Date.parse(iso) + shiftMs).toISOString();
}

export default async function Preview({ searchParams }: Props) {
  const { view = "hq" } = await searchParams;
  const snap = buildCl18MidTournamentSnapshot();
  // Move the synthetic timeline to "now" so countdowns are realistic.
  const shiftMs = Date.now() - Date.parse(snap.nowIso);
  const matches: TournamentMatchRecord[] = snap.matches.map((m) => ({
    ...m,
    scheduledAt: shiftIso(m.scheduledAt, shiftMs),
    actualStartedAt: shiftIso(m.actualStartedAt, shiftMs),
    actualEndedAt: shiftIso(m.actualEndedAt, shiftMs),
  }));
  const label = (id: string | null | undefined) =>
    (id && snap.teamLabels[id]) || "Platzhalter";

  if (view === "hq" || view === "hq-bambini") {
    const bambini = view === "hq-bambini";
    const model = buildControlHqModel({
      tournamentId: snap.tournamentId,
      fields: snap.fields,
      matches: bambini
        ? matches.map((m) => ({ ...m, homeScore: null, awayScore: null, liveHomeScore: null, liveAwayScore: null }))
        : matches,
      teamLabels: snap.teamLabels,
      mode: bambini ? "bambini-no-scoring" : "champions-league",
    });
    return (
      <main className="mx-auto w-full max-w-7xl px-4 py-6" data-r71-preview={view}>
        <TournamentControlHq model={model} realtimeEnabled={false} />
      </main>
    );
  }

  if (view === "helper" || view === "helper-bambini") {
    const bambini = view === "helper-bambini";
    const toView = (m: TournamentMatchRecord): HelperMatchView => ({
      id: m.id,
      status: m.status,
      phase: m.phase === "knockout" ? "knockout" : "group",
      homeLabel: label(m.homeApplicationId),
      awayLabel: label(m.awayApplicationId),
      scheduledAt: m.scheduledAt,
      durationMinutes: m.durationMinutes,
      sortOrder: m.sortOrder,
      rowVersion: m.rowVersion ?? 1,
      liveHomeScore: bambini ? null : m.liveHomeScore ?? null,
      liveAwayScore: bambini ? null : m.liveAwayScore ?? null,
      officialHomeScore: bambini ? null : m.homeScore,
      officialAwayScore: bambini ? null : m.awayScore,
      pausedAt: m.pausedAt ?? null,
      actualStartedAt: m.actualStartedAt ?? null,
      pauseTotalSeconds: m.pauseTotalSeconds ?? 0,
      decidedBy: "regular",
    });
    const fieldMatches = matches
      .filter((m) => m.fieldId === "f1")
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(toView);
    const helperView: HelperFieldView = {
      tournamentId: snap.tournamentId,
      tournamentName: bambini ? "Bambini-Festival (Simulation)" : "Champions League U13 (Simulation)",
      fieldId: "f1",
      fieldName: "Feld 1",
      scoringEnabled: !bambini,
      serverNowIso: new Date().toISOString(),
      matches: fieldMatches,
    };
    return (
      <main className="px-4 py-6" data-r71-preview={view}>
        <HelperFieldBoard view={helperView} />
      </main>
    );
  }

  const ref = (id: string | null) => ({
    label: label(id),
    clubName: label(id),
    logoUrl: null,
  });

  if (view === "qual") {
    const standingsPlayed = Object.keys(snap.teamLabels).map((id, index) => ({
      participantId: id,
      played: index < 12 ? 3 : 1,
      points: Math.max(0, 18 - index),
      rank: index + 1,
    }));
    const model = buildLiveQualificationModel({
      mode: "champions-league",
      cutoff: 8,
      standingsPlayed,
      phaseComplete: false,
      knockoutFixed: false,
    });
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-6" data-r71-preview="qual">
        <h2 className="font-display text-xl font-bold tracking-wide text-ink uppercase">
          {model.tableTitle}
        </h2>
        {model.legend ? <p className="mt-2 text-[13px] text-muted">{model.legend}</p> : null}
        <ol className="mt-4 grid gap-1">
          {standingsPlayed.slice(0, 16).map((row) => (
            <li
              key={row.participantId}
              className={
                "flex items-center justify-between border border-line bg-white px-3 py-2 text-[14px] " +
                (row.rank <= model.cutoff ? "bg-emerald-50" : "")
              }
            >
              <span>
                {row.rank}. {label(row.participantId)}
              </span>
              <span className="tabular-nums text-muted">{row.points} P</span>
            </li>
          ))}
        </ol>
      </main>
    );
  }

  if (view === "ko") {
    const teamMap = new Map(
      Object.entries(snap.teamLabels).map(([id, teamLabel]) => [
        id,
        { id, label: teamLabel, clubName: teamLabel, teamName: teamLabel, logoUrl: null },
      ]),
    );
    const fieldNameById = new Map(snap.fields.map((f) => [f.id, f.name]));
    const ko = buildLiveKnockoutViews({
      matches,
      teamMap,
      fieldNameById,
    });
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-6" data-r71-preview="ko">
        <KnockoutBracketToggle
          bracketRounds={ko.bracketRounds}
          listRounds={ko.rounds}
          placements={ko.placements}
          numberEntries={[]}
          heading="K.-o.-Runde"
          description="Platzhalter und Listenreihenfolge (Platz 3 vor Finale)."
        />
      </main>
    );
  }

  // view === "live": public live cards (interim on live, official on completed)
  const live = matches.filter((m) => m.status === "live");
  const done = matches.filter((m) => m.status === "completed").slice(-2);
  const next = matches.filter((m) => m.status === "scheduled").slice(0, 2);
  return (
    <main className="mx-auto grid w-full max-w-3xl gap-3 px-4 py-6" data-r71-preview="live">
      <p className="border border-line bg-white px-4 py-3 text-[13px] text-muted">
        Zwischenstand (live) ≠ offizielles Ergebnis (beendet) — synthetische Daten
      </p>
      {live.map((m) => (
        <LiveMatchCard key={m.id} match={m} home={ref(m.homeApplicationId)} away={ref(m.awayApplicationId)} variant="live" fieldLabel={"Feld " + (m.fieldId ?? "").replace("f", "")} groupOrRoundLabel="Ligaphase" />
      ))}
      {done.map((m) => (
        <LiveMatchCard key={m.id} match={m} home={ref(m.homeApplicationId)} away={ref(m.awayApplicationId)} variant="completed" fieldLabel={"Feld " + (m.fieldId ?? "").replace("f", "")} groupOrRoundLabel="Ligaphase" />
      ))}
      {next.map((m) => (
        <LiveMatchCard key={m.id} match={m} home={ref(m.homeApplicationId)} away={ref(m.awayApplicationId)} variant="next" fieldLabel={"Feld " + (m.fieldId ?? "").replace("f", "")} groupOrRoundLabel="Ligaphase" />
      ))}
    </main>
  );
}
`;

const SHOTS = [
  // Real app route (no DB needed): helper entry without session.
  { file: "r71-admin-helper-entry", url: "/helper", real: true },
  // Real components + synthetic data (harness route) — mandatory Owner views.
  { file: "r71-admin-control", url: "/r71-preview?view=hq" },
  { file: "r71-admin-control-bambini", url: "/r71-preview?view=hq-bambini" },
  { file: "r71-admin-helper-field", url: "/r71-preview?view=helper" },
  { file: "r71-public-live", url: "/r71-preview?view=live" },
  { file: "r71-public-qual", url: "/r71-preview?view=qual" },
  { file: "r71-public-ko-list", url: "/r71-preview?view=ko" },
];

async function waitForServer(timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/helper`, { redirect: "manual" });
      if (res.status < 500) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

function killTree(child) {
  if (!child?.pid) return;
  spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
}

mkdirSync(OUT, { recursive: true });
mkdirSync(HARNESS_DIR, { recursive: true });
writeFileSync(HARNESS_FILE, HARNESS);

let server;
const results = [];
try {
  server = spawn("npx", ["next", "dev", "-p", String(PORT)], {
    cwd: ROOT,
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: "https://placeholder.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder-anon-key",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "placeholder-publishable-key",
      NEXT_PUBLIC_SITE_URL: BASE,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  let log = "";
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));

  if (!(await waitForServer(120_000))) {
    console.error(log.slice(-3000));
    throw new Error("next dev did not become ready");
  }

  // Headed-capable full Chromium build (headless shell may not be installed).
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.R71_CHROMIUM_PATH || undefined,
  });
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
      locale: "de-DE",
      timezoneId: "Europe/Berlin",
    });
    for (const shot of SHOTS) {
      const page = await context.newPage();
      const out = path.join(OUT, `${shot.file}-${vp.name}.png`);
      try {
        const res = await page.goto(BASE + shot.url, { waitUntil: "networkidle", timeout: 90_000 });
        await page.waitForTimeout(800);
        await page.screenshot({ path: out, fullPage: true });
        results.push({ file: path.relative(ROOT, out), status: res?.status() ?? 0, ok: (res?.status() ?? 0) < 400 });
      } catch (error) {
        results.push({ file: path.relative(ROOT, out), status: 0, ok: false, error: String(error).slice(0, 200) });
      }
      await page.close();
    }
    await context.close();
  }
  await browser.close();
} finally {
  killTree(server);
  if (existsSync(HARNESS_DIR)) rmSync(HARNESS_DIR, { recursive: true, force: true });
  // `next dev` leaves generated route types behind that reference the removed
  // harness and break `tsc`/`next build`; it also rewrites AGENTS.md
  // (`git checkout AGENTS.md` afterwards).
  const devTypes = path.join(ROOT, ".next", "dev");
  if (existsSync(devTypes)) rmSync(devTypes, { recursive: true, force: true });
}

for (const r of results) console.log(r.ok ? "OK  " : "FAIL", r.status, r.file, r.error ?? "");
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} screenshots captured`);
process.exit(failed ? 1 : 0);
