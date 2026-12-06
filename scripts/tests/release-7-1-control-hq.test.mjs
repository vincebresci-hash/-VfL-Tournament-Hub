import test from "node:test";
import { runControlHqContractChecks } from "@/lib/control/control-hq-checks";

test("Release 7.1A Control HQ contracts", () => {
  runControlHqContractChecks();
});
