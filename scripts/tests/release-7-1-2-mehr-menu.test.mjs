/**
 * Release 7.1.2 — functional Mehr menu regression.
 * Simulates opening the Mehr menu at desktop (xl) width and asserts overflow
 * actions are visible (guards the prior xl:hidden-on-all-items bug).
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  computeMehrMenuPosition,
  mehrMenuItemVisibilityClass,
  mehrOverflowLabelsAlwaysVisible,
  resolveMehrMenuDefs,
} from "@/lib/admin/tournament-quick-actions-menu.ts";
import { TOURNAMENT_QUICK_ACTION_DEFS } from "@/lib/admin/tournament-quick-actions.ts";

const caps = { canManageTournaments: true, canViewApplications: true };

/** Mirrors TournamentQuickActionsBar open-state + xl visibility rules. */
function openMehrMenu(capabilities, { viewportIsXl }) {
  const open = true;
  const defs = resolveMehrMenuDefs(capabilities);
  const visibleActions = defs.filter((def) => {
    if (!open) return false;
    const xlHide = mehrMenuItemVisibilityClass(def) === "xl:hidden";
    return !(viewportIsXl && xlHide);
  });
  return {
    open,
    ariaExpanded: true,
    menuTestId: "tournament-quick-actions-mehr-menu",
    visibleActions,
    visibleLabels: visibleActions.map((d) => d.label),
  };
}

test("resolveMehrMenuDefs keeps overflow actions and RBAC gates", () => {
  const full = resolveMehrMenuDefs(caps);
  const labels = full.map((d) => d.label);
  for (const need of [
    "Öffnen",
    "Bearbeiten",
    "Bewerbungen",
    "Spielplan-PDF",
    "Helfer-QR-Code",
    "Live-Link kopieren",
    "Öffentlicher QR-Code",
  ]) {
    assert.ok(labels.includes(need), `Mehr must include ${need}`);
  }

  const noManage = resolveMehrMenuDefs({
    canManageTournaments: false,
    canViewApplications: true,
  });
  assert.ok(!noManage.some((d) => d.id === "bearbeiten"));
  assert.ok(noManage.some((d) => d.id === "bewerbungen"));

  const noApps = resolveMehrMenuDefs({
    canManageTournaments: true,
    canViewApplications: false,
  });
  assert.ok(!noApps.some((d) => d.id === "bewerbungen"));
  assert.ok(noApps.some((d) => d.id === "bearbeiten"));
});

test("mehrMenuItemVisibilityClass only hides primaryWide at xl", () => {
  for (const def of TOURNAMENT_QUICK_ACTION_DEFS) {
    const cls = mehrMenuItemVisibilityClass(def);
    if (def.primaryWide) {
      assert.equal(cls, "xl:hidden");
    } else {
      assert.equal(cls, undefined, `${def.id} must not be xl:hidden in Mehr`);
    }
  }
  const always = mehrOverflowLabelsAlwaysVisible(caps);
  assert.ok(always.includes("Öffnen"));
  assert.ok(always.includes("Bearbeiten"));
  assert.ok(always.includes("Bewerbungen"));
  assert.ok(always.includes("Spielplan-PDF"));
});

test("computeMehrMenuPosition flips above near bottom of viewport", () => {
  const below = computeMehrMenuPosition(
    { top: 100, bottom: 132, right: 400 },
    240,
    { width: 1280, height: 800 },
  );
  assert.equal(below.placement, "below");

  const above = computeMehrMenuPosition(
    { top: 700, bottom: 732, right: 400 },
    240,
    { width: 1280, height: 800 },
  );
  assert.equal(above.placement, "above");
  assert.ok(above.top < 700);
});

test("TournamentQuickActionsBar uses portal + correct Mehr gating", () => {
  const bar = readFileSync(
    join(process.cwd(), "src/components/admin/TournamentQuickActionsBar.tsx"),
    "utf8",
  );
  assert.ok(bar.includes("createPortal"), "Mehr menu must portal to document.body");
  assert.ok(
    bar.includes("tournament-quick-actions-mehr-menu"),
    "open menu exposes test id",
  );
  assert.ok(
    bar.includes("opts.inMenu && def.primaryWide"),
    "xl:hidden only for primaryWide menu items",
  );
  assert.ok(
    !/opts\.inMenu\s*\?\s*[\"']xl:hidden[\"']/.test(bar),
    "must not apply xl:hidden to every menu item",
  );
  assert.ok(bar.includes('event.key === "Escape"'), "Escape closes menu");
  assert.ok(bar.includes("mousedown"), "outside click closes menu");
  assert.ok(bar.includes("openMenu"), "explicit open path");
  assert.ok(bar.includes("closeMenu"), "explicit close path");
});

test("functional: opening Mehr at xl shows overflow actions", () => {
  const menu = openMehrMenu(caps, { viewportIsXl: true });
  assert.equal(menu.open, true);
  assert.equal(menu.ariaExpanded, true);
  assert.equal(menu.menuTestId, "tournament-quick-actions-mehr-menu");

  for (const label of [
    "Öffnen",
    "Bearbeiten",
    "Bewerbungen",
    "Spielplan-PDF",
  ]) {
    assert.ok(
      menu.visibleLabels.includes(label),
      `opened Mehr at xl must show ${label}`,
    );
  }

  // primaryWide items fold to inline buttons at xl — not required inside Mehr
  assert.ok(!menu.visibleLabels.includes("Live-Link kopieren"));
  assert.ok(!menu.visibleLabels.includes("Öffentlicher QR-Code"));
  assert.ok(!menu.visibleLabels.includes("Helfer-QR-Code"));

  const phone = openMehrMenu(caps, { viewportIsXl: false });
  assert.ok(phone.visibleLabels.includes("Live-Link kopieren"));
  assert.ok(phone.visibleLabels.includes("Öffnen"));
});
