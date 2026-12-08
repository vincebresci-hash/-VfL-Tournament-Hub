import test from "node:test";
import { runRelease711Checks } from "@/lib/live/release-7-1-1-checks";
import { runRelease711ExtraTimeChecks } from "@/lib/control/release-7-1-1-extra-time-checks";

test("Release 7.1.1 public clock, progress, sponsor/PDF polish contracts", () => {
  runRelease711Checks();
});

test("Release 7.1.1 extra time + helper Gesamtturnier progress contracts", () => {
  runRelease711ExtraTimeChecks();
});
