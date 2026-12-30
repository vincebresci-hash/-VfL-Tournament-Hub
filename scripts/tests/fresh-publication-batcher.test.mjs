import test from "node:test";
import assert from "node:assert/strict";
import { createFreshPublicationBatcher } from "../../src/lib/live/fresh-publication-batcher.ts";

const options = { windowMs: 1, maxPending: 2048, maxKeys: 32, maxQueueMs: 5000 };
const deferred = () => {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
};

for (const n of [500, 750, 1000]) {
  test(`fresh publication batch: ${n} queued requests share one query`, async () => {
    let calls = 0;
    const batch = createFreshPublicationBatcher(async ids => {
      calls++;
      assert.deepEqual(ids, ["published"]);
      return new Map([["published", "generation-A"]]);
    }, options);
    const results = await Promise.all(Array.from({ length: n }, () => batch("published")));
    assert.equal(calls, 1);
    assert.ok(results.every(v => v === "generation-A"));
    assert.equal(await batch("published"), "generation-A");
    assert.equal(calls, 2, "completed permission decisions must never be reused");
  });
}

test("fresh publication: late request sees withdrawal, independent keys, failure recovery", async () => {
  const started = deferred(), release = deferred();
  let published = true, fail = false, calls = 0;
  const batch = createFreshPublicationBatcher(async ids => {
    calls++;
    const data = new Map(ids.flatMap(id => id === "other" ? [[id, "other-generation"]] : id === "a" && published ? [[id, "generation-A"]] : []));
    if (calls === 1) { started.resolve(); await release.promise; }
    if (fail) throw Error("offline");
    return data;
  }, options);
  const old = batch("a");
  await started.promise;
  published = false;
  const late = batch("a");
  const other = batch("other");
  const unknown = batch("unknown");
  release.resolve();
  assert.equal(await old, "generation-A");
  assert.deepEqual(await Promise.all([late, other, unknown]), [null, "other-generation", null]);
  assert.equal(calls, 2);
  fail = true;
  await assert.rejects(batch("a"), /offline/);
  fail = false;
  published = true;
  assert.equal(await batch("a"), "generation-A");
  assert.equal(calls, 4);
});

test("fresh publication: bound query size, disallow overload and release expired waiters", async () => {
  const entered = deferred(), release = deferred();
  const batches = [];
  const batch = createFreshPublicationBatcher(async ids => {
    batches.push(ids);
    if (batches.length === 1) { entered.resolve(); await release.promise; }
    return new Map(ids.map(id => [id, id]));
  }, { ...options, maxPending: 2, maxKeys: 1, maxQueueMs: 30 });
  const first = batch("first");
  await entered.promise;
  const second = assert.rejects(batch("second"), /queue timeout/);
  const third = assert.rejects(batch("third"), /queue timeout/);
  await assert.rejects(batch("fourth"), /queue full/);
  await Promise.all([second, third]);
  release.resolve();
  assert.equal(await first, "first");
  assert.deepEqual(await Promise.all([batch("fifth"), batch("sixth")]), ["fifth", "sixth"]);
  assert.deepEqual(batches, [["first"], ["fifth"], ["sixth"]]);
});
