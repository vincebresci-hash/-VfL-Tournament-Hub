import test from "node:test";
import assert from "node:assert/strict";
import { retryKnockoutWriteConflict, KNOCKOUT_WRITE_CONFLICT } from "../../src/lib/control/knockout-post-finish-retry.ts";

test("three concurrent KO planners re-read after a rejected atomic write", async () => {
  let version = 1, commits = 0, plans = 0;
  let filled = false;
  const attempt = async () => {
    plans++;
    const readVersion = version;
    const needsWrite = !filled;
    await new Promise(resolve => setImmediate(resolve));
    if (!needsWrite) return { error: null };
    if (readVersion !== version) return { error: KNOCKOUT_WRITE_CONFLICT };
    filled = true; version++; commits++;
    return { error: null };
  };
  const results = await Promise.all(Array.from({length:3}, () => retryKnockoutWriteConflict(attempt)));
  assert.deepEqual(results, Array.from({length:3}, () => ({error:null})));
  assert.equal(commits,1);
  assert.equal(plans,5);
});

test("persistent conflict is bounded; unrelated or ambiguous failures are not retried", async () => {
  let calls = 0;
  assert.deepEqual(await retryKnockoutWriteConflict(async () => {calls++;return {error:KNOCKOUT_WRITE_CONFLICT};}), {error:KNOCKOUT_WRITE_CONFLICT});
  assert.equal(calls,3);
  calls = 0;
  assert.deepEqual(await retryKnockoutWriteConflict(async () => {calls++;return {error:"database unavailable"};}), {error:"database unavailable"});
  assert.equal(calls,1);
  calls = 0;
  await assert.rejects(retryKnockoutWriteConflict(async () => {calls++;throw Error("transport failure");}), /transport failure/);
  assert.equal(calls,1);
});
