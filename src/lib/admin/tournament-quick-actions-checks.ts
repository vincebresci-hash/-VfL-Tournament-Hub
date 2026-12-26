/**
 * Release 7.1.2 Phase 1 — Module A + Owner-correction checks.
 * Local only; does not create helper tokens or touch prod data.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  TOURNAMENT_QUICK_ACTION_DEFS,
  buildTournamentQuickActionHref,
  compareTournamentsForQuickControl,
  HELPER_ACCESS_PANEL_HASH,
  publicLivePath,
  publicLiveQrPath,
} from "@/lib/admin/tournament-quick-actions";
import {
  DEFAULT_CONTROL_CENTER_FILTERS,
  buildControlCenterTournament,
  filterControlCenterTournaments,
  resolveControlCenterSelection,
} from "@/lib/admin/tournament-control-filters";
import {
  deriveTournamentOpsStatus,
  compareTournamentsByOps,
  isActuallyRunning,
} from "@/lib/admin/tournament-ops-status";
import {
  READINESS_STATUS_LABELS,
  unknownTournamentReadiness,
} from "@/lib/admin/tournament-readiness";
import {
  helperServiceDeploymentKind,
  helperServiceUnavailableMessage,
  HELPER_SERVICE_UNAVAILABLE_PREVIEW_MESSAGE,
  isHelperServiceConfigured,
} from "@/lib/control/helper-service-config";

function read(rel: string) {
  return readFileSync(join(process.cwd(), rel), "utf8");
}

// --- P0: no duplicate Realtime on /admin/steuerung panels -----------------
const panels = read("src/components/admin/TournamentControlCenterPanels.tsx");
assert(
  panels.includes("enableLiveRefresh={false}"),
  "P0: QuickControl must not open a second LiveAutoRefresh on control center",
);
assert(
  panels.includes("TournamentControlHq"),
  "control center still reuses Control HQ",
);
const liveRefresh = read("src/components/live/LiveAutoRefresh.tsx");
assert(
  liveRefresh.includes("channelKey") &&
    liveRefresh.includes("live-tournament-${tournamentId}-${channelKey}"),
  "LiveAutoRefresh uses unique channel topics per instance",
);
const hq = read("src/components/admin/control/TournamentControlHq.tsx");
assert(hq.includes('channelKey="control-hq"'), "HQ uses control-hq channel key");
const qc = read("src/components/admin/control/TournamentQuickControl.tsx");
assert(
  qc.includes("enableLiveRefresh") && qc.includes('channelKey="quick-control"'),
  "QuickControl supports gated LiveAutoRefresh with distinct channel key",
);
const steuerungPage = read("src/app/admin/steuerung/page.tsx");
assert(
  steuerungPage.includes("try {") &&
    steuerungPage.includes("detailLoadError") &&
    steuerungPage.includes("loadError={detailLoadError}"),
  "steuerung page isolates detail load failures without JSX in try/catch",
);
assert(
  steuerungPage.includes("detailProps = {") &&
    /} catch \{[\s\S]*detailSlot = \(\s*<TournamentControlCenterPanels/.test(
      steuerungPage,
    ),
  "P0 lint: JSX for panels is assigned only after try/catch (not inside try)",
);
assert(
  !/try\s*\{[^}]*detailSlot\s*=\s*</.test(steuerungPage),
  "P0 lint: detailSlot JSX not assigned inside try block",
);
assert(
  steuerungPage.includes("redirect(") &&
    steuerungPage.includes("tournament=${encodeURIComponent"),
  "auto-select redirects to stable tournament URL",
);

// --- Ops status: publish ≠ running ----------------------------------------
assert.equal(
  deriveTournamentOpsStatus({
    registrationStatus: "active",
    livePublishedAt: "2026-12-11T08:00:00Z",
    runningMatchCount: 0,
    pausedMatchCount: 0,
  }),
  "live-published",
);
assert.equal(
  deriveTournamentOpsStatus({
    registrationStatus: "active",
    livePublishedAt: "2026-12-11T08:00:00Z",
    runningMatchCount: 1,
    pausedMatchCount: 0,
  }),
  "running",
);
assert.equal(
  deriveTournamentOpsStatus({
    registrationStatus: "active",
    livePublishedAt: null,
    runningMatchCount: 0,
    pausedMatchCount: 2,
  }),
  "paused",
);
assert.equal(isActuallyRunning("live-published"), false);
assert.equal(isActuallyRunning("running"), true);

const sortedOps = [
  {
    name: "Finished",
    date: "2026-01-01",
    startTime: "09:00",
    opsStatus: "completed" as const,
  },
  {
    name: "Afternoon",
    date: "2026-12-12",
    startTime: "15:00",
    opsStatus: "upcoming" as const,
  },
  {
    name: "Morning",
    date: "2026-12-12",
    startTime: "09:00",
    opsStatus: "upcoming" as const,
  },
  {
    name: "Running now",
    date: "2026-12-11",
    startTime: "10:00",
    opsStatus: "running" as const,
  },
].sort(compareTournamentsByOps);
assert.equal(sortedOps[0].name, "Running now");
assert.equal(sortedOps[1].name, "Morning", "morning before afternoon");
assert.equal(sortedOps[2].name, "Afternoon");
assert.equal(sortedOps[3].name, "Finished");

const fixtures = [
  buildControlCenterTournament({
    id: "1",
    slug: "run",
    name: "Running",
    ageGroup: "U13",
    date: "2026-12-11",
    startTime: "09:00",
    status: "active",
    livePublishedAt: "2026-12-11T08:00:00Z",
    archivedAt: null,
    runningMatchCount: 1,
    pausedMatchCount: 0,
  }),
  buildControlCenterTournament({
    id: "2",
    slug: "pub",
    name: "Only published",
    ageGroup: "U10",
    date: "2026-12-20",
    startTime: "10:00",
    status: "active",
    livePublishedAt: "2026-12-01T08:00:00Z",
    archivedAt: null,
    runningMatchCount: 0,
    pausedMatchCount: 0,
  }),
  buildControlCenterTournament({
    id: "3",
    slug: "done",
    name: "Done",
    ageGroup: "U13",
    date: "2026-11-01",
    startTime: "09:00",
    status: "completed",
    livePublishedAt: null,
    archivedAt: null,
  }),
];
assert.equal(fixtures[1].opsStatus, "live-published");
assert.equal(
  filterControlCenterTournaments(
    fixtures,
    { ...DEFAULT_CONTROL_CENTER_FILTERS, scope: "live" },
    "2026-12-11",
  ).map((t) => t.id).join(","),
  "1",
  "Live filter = actually running only",
);
assert.equal(
  resolveControlCenterSelection(
    fixtures,
    null,
    DEFAULT_CONTROL_CENTER_FILTERS,
    "2026-12-11",
  ),
  "1",
  "auto-select prefers running first",
);
assert.equal(
  resolveControlCenterSelection(
    fixtures,
    "2",
    DEFAULT_CONTROL_CENTER_FILTERS,
    "2026-12-11",
  ),
  "2",
  "explicit URL selection respected",
);

assert.equal(
  compareTournamentsForQuickControl(
    { name: "A", date: "2026-12-12", startTime: "15:00", opsStatus: "upcoming" },
    { name: "B", date: "2026-12-12", startTime: "09:00", opsStatus: "upcoming" },
  ) > 0,
  true,
);

// --- German labels / UX ----------------------------------------------------
assert.equal(
  TOURNAMENT_QUICK_ACTION_DEFS.find((d) => d.id === "public-live")?.label,
  "Live-Ansicht",
);
assert.equal(
  TOURNAMENT_QUICK_ACTION_DEFS.find((d) => d.id === "public-qr")?.label,
  "Öffentlicher QR-Code",
);
assert.equal(
  TOURNAMENT_QUICK_ACTION_DEFS.find((d) => d.id === "helfer-qr")?.label,
  "Helfer-QR-Code",
);
assert.equal(READINESS_STATUS_LABELS.unknown, "Nicht geprüft");
assert.equal(unknownTournamentReadiness("tid").percent, null);
assert.equal(unknownTournamentReadiness("tid").overall, "unknown");
const dashboard = read("src/components/admin/AdminDashboard.tsx");
const cards = read("src/components/admin/TournamentAdminCard.tsx");
const center = read("src/components/admin/TournamentControlCenter.tsx");
assert(!dashboard.includes("ReadinessStubChip"), "dashboard uses Module B readiness");
assert(!cards.includes("ReadinessStubChip"), "overview uses Module B readiness");
assert(!center.includes("ReadinessStubChip"), "steuerung uses Module B readiness");
assert(dashboard.includes("TournamentReadinessChip"), "dashboard chip present");
assert(cards.includes("TournamentReadinessDetail"), "overview detail present");
assert(center.includes("TournamentReadinessDetail"), "steuerung detail present");

assert(
  center.includes("Alle wichtigen Turnierfunktionen zentral verwalten."),
  "German description without technical jargon",
);
assert(!center.includes("Statusmaschine"), "no statusmaschine copy");
assert(
  !center.includes("<code") && !center.includes("stabile URL"),
  "no technical URL hint shown as regular user text",
);
assert(center.includes("control-center-date"), "date filter present");
assert(center.includes("control-center-mobile-picker"), "mobile picker present");
assert(center.includes("max-h-[min(70vh,52rem)]"), "left list independently scrollable");

assert.equal(
  buildTournamentQuickActionHref("public-live", { id: "tid", slug: "x" }),
  publicLivePath("tid"),
);
assert.equal(
  buildTournamentQuickActionHref("helfer-qr", { id: "tid", slug: "x" }),
  `/admin/turniere/tid/steuerung#${HELPER_ACCESS_PANEL_HASH}`,
);
assert.equal(publicLiveQrPath("tid"), "/live/tid/qr");

// --- Helper service (no secrets) ------------------------------------------
assert.equal(typeof isHelperServiceConfigured(), "boolean");
assert(
  helperServiceUnavailableMessage().length > 20,
  "unavailable message present",
);
assert.equal(
  typeof helperServiceDeploymentKind(),
  "string",
);
assert(
  HELPER_SERVICE_UNAVAILABLE_PREVIEW_MESSAGE.includes("Preview"),
  "preview banner labels Preview clearly",
);
assert(
  !HELPER_SERVICE_UNAVAILABLE_PREVIEW_MESSAGE.toLowerCase().includes("service_role_key="),
  "preview message never prints secret values",
);
const helperPanel = read("src/components/admin/control/HelperTokenPanel.tsx");
assert(
  helperPanel.includes("unavailableMessage"),
  "helper panel accepts preview-aware message override",
);

const bar = read("src/components/admin/TournamentQuickActionsBar.tsx");
assert(bar.includes("primaryWide") || bar.includes("wideOnly"), "wide desktop QR actions");
assert(!bar.includes("/api/helper/"), "no helper exchange URLs in quick actions");
assert(bar.includes("createPortal"), "Mehr menu portals to body (no overflow clip)");
assert(
  bar.includes("opts.inMenu && def.primaryWide"),
  "Mehr xl:hidden only for primaryWide — overflow actions stay visible on desktop",
);
assert(
  !/opts\.inMenu\s*\?\s*["']xl:hidden["']/.test(bar),
  "regression: must not apply xl:hidden to every Mehr item",
);
assert(bar.includes("tournament-quick-actions-mehr-menu"), "open Mehr menu test id");
assert(bar.includes('event.key === "Escape"'), "Escape closes Mehr");

const menuHelpers = read("src/lib/admin/tournament-quick-actions-menu.ts");
assert(
  menuHelpers.includes("resolveMehrMenuDefs") &&
    menuHelpers.includes("computeMehrMenuPosition"),
  "shared Mehr menu helpers present",
);

console.log("tournament-quick-actions-checks: ok");
