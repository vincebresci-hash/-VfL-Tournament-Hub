import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceDemoField, createDemoField, DEMO_MATCH_SECONDS, manualWaitSeconds,
  nextDemoMatch, presentKickoff, presentSponsor, updateSponsorSettings, visibleSponsor,
} from "../../src/lib/live/bambini-sponsor-preview-model.ts";

test("main sponsor defaults to each field and manual presentation is field-scoped", () => {
  const a = createDemoField("field-1");
  const b = createDemoField("field-2");
  const c = createDemoField("field-3");
  const result = presentSponsor(a, 1000);
  assert.equal(visibleSponsor(result, 1000).sponsorId, "schuler");
  assert.equal(visibleSponsor(b, 1000), null);
  assert.equal(visibleSponsor(c, 1000), null);
  assert.equal(visibleSponsor(result, 8999).trigger, "manual");
  assert.equal(visibleSponsor(result, 9000), null);
});

test("one manual announcement per cooldown window, no interruption of a visible banner", () => {
  const field = presentSponsor(createDemoField("field-1"), 1000);
  assert.equal(manualWaitSeconds(field, 1000), 15);
  assert.equal(presentSponsor(field, 2000), field);
  assert.equal(presentSponsor(field, 15999), field);
  assert.equal(presentSponsor(field, 16000).banner.startsAt, 16000);
});

test("automatic halfway announcement occurs exactly once and only for the chosen field", () => {
  const a = createDemoField("field-1");
  const b = createDemoField("field-2");
  const before = advanceDemoField(a, 269, 1000);
  assert.equal(before.banner, null);
  const halfway = advanceDemoField(before, 1, 2000);
  assert.equal(halfway.banner.trigger, "half");
  assert.equal(halfway.halfSeen, true);
  assert.equal(advanceDemoField(halfway, 1, 13000).banner.startsAt, 2000);
  assert.equal(b.halfSeen, false);
});

test("paused match never advances; completed match enters break once", () => {
  const a = createDemoField("field-1");
  const paused = { ...a, phase: "paused" };
  assert.equal(advanceDemoField(paused, 300, 1000), paused);
  const ended = advanceDemoField(a, DEMO_MATCH_SECONDS, 2000);
  assert.equal(ended.phase, "break");
  assert.equal(ended.banner.trigger, "break");
  assert.equal(advanceDemoField(ended, 10, 30000), ended);
});

test("toggle and individual sponsor choice are local, while next match re-arms auto events", () => {
  const a = updateSponsorSettings(createDemoField("field-1"), { sponsor: "jako", autoHalf: false });
  const b = createDemoField("field-2");
  assert.equal(advanceDemoField(a, 270, 1000).banner, null);
  assert.equal(presentSponsor(a, 2000).banner.sponsorId, "jako");
  assert.equal(b.settings.sponsor, "main");
  const disabled = updateSponsorSettings(presentSponsor(a, 3000), { enabled: false });
  assert.equal(visibleSponsor(disabled, 3000), null);
  assert.equal(presentSponsor(disabled, 100000), disabled);
  const next = nextDemoMatch(advanceDemoField(a, 540, 2000), 12000);
  assert.equal(next.elapsed, 0);
  assert.equal(next.halfSeen, false);
  assert.equal(next.breakSeen, false);
  assert.equal(next.settings.sponsor, "jako");
  assert.equal(next.settings.autoHalf, false);
});

test("kickoff starts with the main sponsor once, naturally re-armed for the next game", () => {
  const started = createDemoField("field-1", 1000);
  assert.equal(visibleSponsor(started, 1000).trigger, "kickoff");
  assert.equal(started.banner.sponsorId, "schuler");
  assert.equal(visibleSponsor(started, 9000), null);
  assert.equal(presentKickoff(started, 12000), started);
  assert.equal(presentKickoff({ ...started, phase: "paused" }, 12000).banner.startsAt, 1000);
  const next = nextDemoMatch(updateSponsorSettings(started, { sponsor: "jako" }), 15000);
  assert.equal(next.banner.trigger, "kickoff");
  assert.equal(next.banner.sponsorId, "jako");
  assert.equal(next.matchNumber, 2);
});

test("kickoff automatic toggle and overall disable are respected without delayed replay", () => {
  const off = updateSponsorSettings(createDemoField("field-2"), { autoStart: false });
  const start = presentKickoff(off, 1000);
  assert.equal(start.banner, null);
  assert.equal(start.kickoffSeen, true);
  assert.equal(presentKickoff(updateSponsorSettings(start, { autoStart: true }), 2000).banner, null);
  const disabled = updateSponsorSettings(createDemoField("field-3"), { enabled: false });
  assert.equal(presentKickoff(disabled, 1000).banner, null);
});

test("new match boundaries replace the visible kickoff instead of stacking banners", () => {
  const started = createDemoField("field-1", 1000);
  const halfway = advanceDemoField(started, DEMO_MATCH_SECONDS / 2, 2000);
  assert.equal(halfway.banner.trigger, "half");
  const ended = advanceDemoField(halfway, DEMO_MATCH_SECONDS / 2, 3000);
  assert.equal(ended.banner.trigger, "break");
  assert.equal(ended.banner.endsAt, 11000);
});
