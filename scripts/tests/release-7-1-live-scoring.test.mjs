import test from "node:test";
import { runLiveScoreDisplayChecks } from "@/lib/control/live-score-display-checks";

test("Release 7.1B live scoring: interim is not official", () => {
  runLiveScoreDisplayChecks();
});
