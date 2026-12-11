/**
 * Release 7.1.2 Phase 1 — Module A structural + pure checks.
 * Local only; does not create helper tokens or touch prod data.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  TOURNAMENT_QUICK_ACTION_DEFS,
  buildTournamentQuickActionHref,
  compareTournamentsForQuickControl,
  isQuickActionAllowed,
  publicLivePath,
  publicLiveQrPath,
  HELPER_ACCESS_PANEL_HASH,
} from "@/lib/admin/tournament-quick-actions";
import {
  DEFAULT_CONTROL_CENTER_FILTERS,
  filterControlCenterTournaments,
  type ControlCenterTournament,
} from "@/lib/admin/tournament-control-filters";
import {
  getReadinessStubChip,
  READINESS_STUB_CHIP,
} from "@/lib/admin/readiness-stub";

function read(rel: string) {
  return readFileSync(join(process.cwd(), rel), "utf8");
}

const REQUIRED_ACTIONS = [
  "spielsteuerung",
  "helferzugaenge",
  "helfer-qr",
  "public-live",
  "copy-live-link",
  "public-qr",
  "spielplan",
  "spielplan-pdf",
  "oeffnen",
  "bearbeiten",
  "bewerbungen",
] as const;

for (const id of REQUIRED_ACTIONS) {
  assert(
    TOURNAMENT_QUICK_ACTION_DEFS.some((def) => def.id === id),
    `quick action catalog includes ${id}`,
  );
}

const target = { id: "tid-1", slug: "u13-cup" };
assert.equal(
  buildTournamentQuickActionHref("spielsteuerung", target),
  "/admin/turniere/tid-1/steuerung",
);
assert.equal(
  buildTournamentQuickActionHref("helfer-qr", target),
  `/admin/turniere/tid-1/steuerung#${HELPER_ACCESS_PANEL_HASH}`,
);
assert.equal(
  buildTournamentQuickActionHref("helferzugaenge", target),
  `/admin/turniere/tid-1/steuerung#${HELPER_ACCESS_PANEL_HASH}`,
);
assert.equal(buildTournamentQuickActionHref("public-live", target), publicLivePath("tid-1"));
assert.equal(buildTournamentQuickActionHref("public-qr", target), publicLiveQrPath("tid-1"));
assert.equal(buildTournamentQuickActionHref("copy-live-link", target), null);
assert.equal(
  buildTournamentQuickActionHref("bewerbungen", target),
  "/admin/bewerbungen?turnier=u13-cup",
);

assert.equal(
  isQuickActionAllowed(
    TOURNAMENT_QUICK_ACTION_DEFS.find((d) => d.id === "bearbeiten")!,
    { canManageTournaments: false, canViewApplications: true },
  ),
  false,
);
assert.equal(
  isQuickActionAllowed(
    TOURNAMENT_QUICK_ACTION_DEFS.find((d) => d.id === "bewerbungen")!,
    { canManageTournaments: true, canViewApplications: false },
  ),
  false,
);

const sorted = [
  { name: "B", date: "2026-06-02", livePublishedAt: null },
  { name: "A", date: "2026-06-01", livePublishedAt: "2026-06-01T10:00:00Z" },
  { name: "C", date: "2026-05-01", livePublishedAt: null },
].sort(compareTournamentsForQuickControl);
assert.equal(sorted[0].name, "A", "live-published first");
assert.equal(sorted[1].name, "C", "then chronological");

const fixtures: ControlCenterTournament[] = [
  {
    id: "1",
    slug: "live-a",
    name: "Live A",
    ageGroup: "U13",
    date: "2026-12-11",
    status: "active",
    livePublishedAt: "2026-12-11T09:00:00Z",
    archivedAt: null,
  },
  {
    id: "2",
    slug: "up-b",
    name: "Upcoming B",
    ageGroup: "U10",
    date: "2026-12-12",
    status: "active",
    livePublishedAt: null,
    archivedAt: null,
  },
  {
    id: "3",
    slug: "done-c",
    name: "Done C",
    ageGroup: "U13",
    date: "2026-11-01",
    status: "completed",
    livePublishedAt: null,
    archivedAt: null,
  },
];

assert.equal(
  filterControlCenterTournaments(
    fixtures,
    { ...DEFAULT_CONTROL_CENTER_FILTERS, scope: "live" },
    "2026-12-11",
  ).length,
  1,
);
assert.equal(
  filterControlCenterTournaments(
    fixtures,
    { ...DEFAULT_CONTROL_CENTER_FILTERS, scope: "today" },
    "2026-12-11",
  )[0]?.id,
  "1",
);
assert.equal(
  filterControlCenterTournaments(
    fixtures,
    { ...DEFAULT_CONTROL_CENTER_FILTERS, scope: "completed" },
    "2026-12-11",
  )[0]?.id,
  "3",
);
assert.equal(
  filterControlCenterTournaments(
    fixtures,
    { ...DEFAULT_CONTROL_CENTER_FILTERS, query: "upcoming" },
    "2026-12-11",
  )[0]?.id,
  "2",
);

const stub = getReadinessStubChip("any");
assert.equal(stub.code, "unknown");
assert.equal(stub.provisional, true);
assert.equal(stub.scorePercent, null);
assert.equal(READINESS_STUB_CHIP.code, "unknown");

// --- wiring / security surfaces -------------------------------------------
const nav = read("src/lib/admin-navigation.ts");
assert(nav.includes('href: "/admin/steuerung"'), "sidebar Turniersteuerung href");
assert(nav.includes('label: "Turniersteuerung"'), "sidebar Turniersteuerung label");
assert(nav.includes("IconWhistle"), "sidebar uses whistle icon");

const access = read("src/lib/rbac/admin-access.ts");
assert(access.includes('"/admin/steuerung"'), "RBAC route + nav for steuerung");
assert(
  access.includes('{ prefix: "/admin/steuerung", permissions: ["tournaments.view"] }'),
  "steuerung requires tournaments.view",
);

const dash = read("src/components/admin/AdminDashboard.tsx");
assert(dash.includes("TournamentQuickActionsBar"), "dashboard uses shared quick actions");
assert(dash.includes('href: "/admin/steuerung"'), "dashboard schnelleinstieg Turniersteuerung");
assert(dash.includes("ReadinessStubChip"), "dashboard readiness stub chip");

const card = read("src/components/admin/TournamentAdminCard.tsx");
assert(card.includes("TournamentQuickActionsBar"), "turniere list uses shared quick actions");

const center = read("src/components/admin/TournamentControlCenter.tsx");
assert(center.includes("TournamentQuickActionsBar"), "control center quick actions");
assert(center.includes('params.set("tournament", id)'), "stable URL selection");

const page = read("src/app/admin/steuerung/page.tsx");
assert(page.includes("TournamentControlHq") || page.includes("TournamentControlCenterPanels"), "steuerung page reuses HQ");
assert(page.includes("HelperTokenPanel") || page.includes("TournamentControlCenterPanels"), "steuerung reuses helper panel");

const panels = read("src/components/admin/TournamentControlCenterPanels.tsx");
assert(panels.includes("TournamentControlHq"), "panels reuse Control HQ");
assert(panels.includes("TournamentQuickControl"), "panels reuse QuickControl");
assert(panels.includes("HelperTokenPanel"), "panels reuse HelperTokenPanel");
assert(
  !panels.includes("generateHelperToken") && !panels.includes("issueHelperTokenAction"),
  "panels do not invent a second helper issuance path",
);

const helperPanel = read("src/components/admin/control/HelperTokenPanel.tsx");
assert(helperPanel.includes('id: "helfer-zugaenge"'), "helper panel deep-link id");
assert(helperPanel.includes('data-helper-qr-protected": "true"'), "helper QR marked protected");

const bar = read("src/components/admin/TournamentQuickActionsBar.tsx");
assert(bar.includes('data-action-audience="helper-protected"') || bar.includes("helper-protected"), "helper audience marked");
assert(bar.includes("Öffentlicher Live-QR") || bar.includes("public-qr"), "public QR distinguished");
assert(!bar.includes("/api/helper/"), "quick actions never expose helper exchange URLs");
assert(!bar.includes("plaintext"), "no helper plaintext in quick actions");

const stubUi = read("src/components/admin/ReadinessStubChip.tsx");
assert(stubUi.includes('data-readiness-provisional'), "stub chip marks provisional");
assert(!stubUi.includes("85%") && !stubUi.includes("scorePercent: 85"), "no fake readiness percent");

console.log("tournament-quick-actions-checks: ok");
