import test from "node:test";
import { runHelperTokenContractChecks } from "@/lib/control/helper-token-checks";

test("Release 7.1B helper tokens: hash-only, scoped, no service role in client", () => {
  runHelperTokenContractChecks();
});
