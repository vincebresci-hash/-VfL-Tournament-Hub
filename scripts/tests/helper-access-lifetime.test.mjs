import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatHelperCountdown,
  helperAccessProgressRatio,
  helperAccessRemainingMs,
  helperAccessStatusLabel,
  helperAccessUrgency,
  secondsUntilHelperExpiry,
} from "../../src/lib/control/helper-access-lifetime.ts";

describe("helper access lifetime", () => {
  it("formats countdown as HH:MM:SS", () => {
    assert.equal(formatHelperCountdown(0), "00:00:00");
    assert.equal(formatHelperCountdown(3661000), "01:01:01");
  });

  it("classifies urgency bands", () => {
    assert.equal(helperAccessUrgency(0), "expired");
    assert.equal(helperAccessUrgency(14 * 60 * 1000), "critical");
    assert.equal(helperAccessUrgency(50 * 60 * 1000), "warn");
    assert.equal(helperAccessUrgency(2 * 60 * 60 * 1000), "ok");
  });

  it("computes remaining and progress from absolute window", () => {
    const created = "2026-12-08T17:30:00.000Z";
    const expires = "2026-12-09T05:30:00.000Z";
    const mid = Date.parse("2026-12-08T23:30:00.000Z");
    assert.equal(helperAccessRemainingMs(expires, mid), 6 * 60 * 60 * 1000);
    assert.ok(Math.abs(helperAccessProgressRatio(created, expires, mid) - 0.5) < 0.001);
    assert.equal(secondsUntilHelperExpiry(expires, mid), 6 * 60 * 60);
  });

  it("exposes status labels for a11y", () => {
    assert.match(helperAccessStatusLabel("ok"), /aktiv/i);
    assert.match(helperAccessStatusLabel("expired"), /abgelaufen/i);
  });
});
