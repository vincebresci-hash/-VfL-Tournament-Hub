import test from "node:test";
import { runLiveMessageContractChecks } from "@/lib/control/live-message-checks";

test("Release 7.1E live messages with audience isolation", () => {
  runLiveMessageContractChecks();
});
