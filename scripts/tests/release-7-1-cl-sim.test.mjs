import test from "node:test";
import {
  runBambiniSimulation,
  runCl18ThreeFieldSimulation,
  runClassicGroupsKnockoutMiniSimulation,
  runFinishConcurrencyContractChecks,
} from "@/lib/control/release-7-1-cl-sim-checks";

test("Release 7.1F CL 18-team / 3-field simulation (offline, pure)", () => {
  runCl18ThreeFieldSimulation();
});

test("Release 7.1F classic groups + knockout mini fixture", () => {
  runClassicGroupsKnockoutMiniSimulation();
});

test("Release 7.1F Bambini (no scoring) fixture + server guard", () => {
  runBambiniSimulation();
});

test("Release 7.1F finish concurrency contract (source-level SQL)", () => {
  runFinishConcurrencyContractChecks();
});
