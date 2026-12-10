import assert from "node:assert/strict";
import test from "node:test";
import { runHelperTokenContractChecks } from "@/lib/control/helper-token-checks";
import { runHelperMultiFieldChecks } from "@/lib/control/helper-multi-field-checks";
import {
  HELPER_TOKEN_REVEAL_MINUTES,
  formatHelperRevealCountdown,
  helperRevealExpiresAt,
} from "@/lib/control/helper-token-reveal-constants";
import {
  HELPER_TOKEN_REVEAL_COOKIE_SOFT_LIMIT_BYTES,
  estimateSealedRevealCookieBytes,
  openHelperTokenRevealPayload,
  pruneHelperTokenRevealEntries,
  sealHelperTokenRevealPayload,
  upsertHelperTokenRevealEntries,
} from "@/lib/control/helper-token-reveal-crypto";

test("Release 7.1B helper tokens: hash-only, scoped, no service role in client", () => {
  runHelperTokenContractChecks();
});

test("Release 7.1.1 P1 multi-field helper access: membership, single-field BC, migration, wiring", () => {
  runHelperMultiFieldChecks();
});

test("Release 7.1.1 helper token reveal: absolute 30-minute MM:SS countdown", () => {
  assert.equal(HELPER_TOKEN_REVEAL_MINUTES, 30);
  const created = new Date("2026-12-08T12:00:00.000Z");
  const expires = helperRevealExpiresAt(created);
  assert.equal(expires.toISOString(), "2026-12-08T12:30:00.000Z");
  assert.equal(
    formatHelperRevealCountdown(expires.toISOString(), created.getTime()),
    "30:00",
  );
  assert.equal(
    formatHelperRevealCountdown(expires.toISOString(), created.getTime() + 90_000),
    "28:30",
  );
  assert.equal(
    formatHelperRevealCountdown(expires.toISOString(), expires.getTime() + 1_000),
    "00:00",
  );
});

test("Release 7.1.1 helper token reveal: multi-entry upsert, expiry prune, AES seal", () => {
  const key = "test-reveal-key-material-32b";
  const now = Date.parse("2026-12-08T12:00:00.000Z");
  const mk = (id, createdOffsetMin, revealRemainMin = 30) => ({
    tokenId: id,
    tournamentId: "11111111-1111-1111-1111-111111111111",
    fieldId: `field-${id}`,
    label: `Label ${id}`,
    plaintext: `plaintext-token-value-${id}-xxxxxxxxxxxxxxxxxxxx`,
    createdAt: new Date(now + createdOffsetMin * 60_000).toISOString(),
    revealExpiresAt: new Date(now + revealRemainMin * 60_000).toISOString(),
    accessExpiresAt: new Date(now + 12 * 3600_000).toISOString(),
  });

  const first = mk("a", 0, 30);
  const second = mk("b", 1, 29);
  let entries = upsertHelperTokenRevealEntries([], first, [], now);
  entries = upsertHelperTokenRevealEntries(entries, second, [], now);
  assert.equal(entries.length, 2, "two simultaneous reveals coexist");
  assert.deepEqual(
    entries.map((e) => e.tokenId).sort(),
    ["a", "b"],
  );

  const renewed = mk("b2", 2, 30);
  entries = upsertHelperTokenRevealEntries(entries, renewed, ["b"], now);
  assert.equal(entries.length, 2);
  assert.deepEqual(
    entries.map((e) => e.tokenId).sort(),
    ["a", "b2"],
    "renew invalidates old id without dropping sibling",
  );

  const expiredSibling = mk("a", 0, -1);
  entries = pruneHelperTokenRevealEntries([expiredSibling, renewed], now);
  assert.deepEqual(
    entries.map((e) => e.tokenId),
    ["b2"],
    "absolute expiry removes reveal without minting a new token",
  );

  const sealed = sealHelperTokenRevealPayload(
    { v: 1, userId: "admin-1", entries: [first, second] },
    key,
  );
  assert.match(sealed, /^[A-Za-z0-9_-]+$/);
  assert.ok(
    !sealed.includes(first.plaintext) && !sealed.includes(second.plaintext),
    "sealed cookie does not contain plaintext",
  );
  const opened = openHelperTokenRevealPayload(sealed, key);
  assert.equal(opened?.entries.length, 2);
  assert.equal(opened?.entries[0]?.plaintext, first.plaintext);
  assert.equal(openHelperTokenRevealPayload(sealed, "wrong-key-material!!"), null);

  const bytes = estimateSealedRevealCookieBytes(
    {
      v: 1,
      userId: "admin-1",
      entries: Array.from({ length: 8 }, (_, i) => mk(`t${i}`, i, 30 - i)),
    },
    key,
  );
  assert.ok(
    bytes < HELPER_TOKEN_REVEAL_COOKIE_SOFT_LIMIT_BYTES,
    `8 sealed entries stay under soft cookie budget (${bytes} < ${HELPER_TOKEN_REVEAL_COOKIE_SOFT_LIMIT_BYTES})`,
  );
});
