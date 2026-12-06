import test from "node:test";
import { runNextStartableMatchChecks } from "@/lib/control/next-startable-match-checks";

test("Release 7.1 next-startable match contracts", () => {
  runNextStartableMatchChecks();
});
