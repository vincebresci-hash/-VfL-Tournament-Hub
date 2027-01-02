import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { parseSpectatorLimit, signSpectatorLease, verifySpectatorLease, spectatorReturnPath, admissionHref, isSpectatorLivePath, isSpectatorSnapshotPath } from "../../src/lib/live/spectator-admission.ts";
import { spectatorPollingDelay, spectatorRefreshAllowed } from "../../src/lib/live/spectator-refresh-policy.ts";
const secret="local-test-secret-only-0000000000000000000000";
const now=1798884000;
const lease={id:randomUUID(),expiresAt:now+300};
test("disabled by default; only explicit stages; invalid fails closed",()=>{
  assert.equal(parseSpectatorLimit(undefined),null);
  for(const n of [50,100,150]) assert.equal(parseSpectatorLimit(String(n)),n);
  for(const n of ["","0","500","050","false"]) assert.equal(parseSpectatorLimit(n),0);
});
test("valid signed lease, tampering, wrong key and expiration",()=>{
  const token=signSpectatorLease(lease,secret);
  assert.deepEqual(verifySpectatorLease(token,secret,now),lease);
  assert.equal(verifySpectatorLease(token,secret+"x",now),null);
  assert.equal(verifySpectatorLease(token.replace(lease.id,randomUUID()),secret,now),null);
  assert.equal(verifySpectatorLease(token.replace(String(lease.expiresAt),String(lease.expiresAt+1)),secret,now),null);
  assert.equal(verifySpectatorLease(token,secret,lease.expiresAt),null);
  assert.deepEqual(verifySpectatorLease(token,secret,lease.expiresAt+20,120),lease);
  assert.equal(verifySpectatorLease(token,secret,lease.expiresAt+120,120),null);
  assert.equal(verifySpectatorLease(token,null,now),null);
  assert.equal(verifySpectatorLease(token+".foo",secret,now),null);
});
test("only /live is gated, never helper, hall, admin or admission itself",()=>{
  for(const path of ["/live","/live/","/live/snapshot/overview","/live/foo"]) assert.equal(isSpectatorLivePath(path),true);
  for(const path of ["/helper","/hallenanzeige/uuid/daten","/admin","/turniere","/live/einlass","/live/einlass/","/lives"]) assert.equal(isSpectatorLivePath(path),false);
  assert.equal(isSpectatorSnapshotPath("/live/snapshot/overview"),true);
});
test("no open redirect or admission loop",()=>{
  for(const val of ["//evil.test","https://evil.test","/live/einlass","/live/snapshot","/helper","/live/a?x=1","/live/%2F%2Fetc","/live/\"><script>"]) assert.equal(spectatorReturnPath(val),"/live");
  assert.equal(spectatorReturnPath("/live/abc-123"),"/live/abc-123");
  assert.equal(admissionHref("/live/abc-123"),"/live/einlass?next=%2Flive%2Fabc-123");
});
test("pilot restricted to 90–120s regardless of faster public mode; manual requests 60s apart",()=>{
  assert.equal(spectatorPollingDelay(true,0,true,true),90_000);
  assert.equal(spectatorPollingDelay(true,1,true,true),120_000);
  assert.equal(spectatorPollingDelay(false,0,false,false),60_000);
  assert.equal(spectatorRefreshAllowed(59_999,0,true,true,true,true),false);
  assert.equal(spectatorRefreshAllowed(60_000,0,true,true,true,true),true);
  assert.equal(spectatorRefreshAllowed(60_000,0,false,true,true,true),false);
});
