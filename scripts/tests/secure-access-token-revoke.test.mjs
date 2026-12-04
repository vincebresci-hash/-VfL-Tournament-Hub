import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

function read(rel) {
  return readFileSync(join(process.cwd(), rel), "utf8");
}

function sliceFunction(source, startMarker, nextMarkers) {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `missing ${startMarker}`);
  let end = source.length;
  for (const marker of nextMarkers) {
    const at = source.indexOf(marker, start + startMarker.length);
    if (at >= 0 && at < end) end = at;
  }
  return source.slice(start, end);
}

test("acceptance tokens rotate through the existing security-definer RPC", () => {
  const participation = read("src/lib/cancellations/participation-token.ts");
  const recovery = read("src/lib/cancellations/recovery-actions.ts");
  const statusMail = read("src/lib/email/status-mail.ts");
  const baseline = read(
    "supabase/migrations/20261120120000_production_baseline_reconciliation.sql",
  );
  const recoveryMigration = read(
    "supabase/migrations/20260918140000_guest_cancellation_recovery.sql",
  );

  assert.equal(
    participation.includes('.from("secure_access_tokens")'),
    false,
    "the session client must not write secure_access_tokens directly",
  );
  assert.match(
    participation,
    /rpc\("rotate_participation_cancellation_token"/,
  );
  assert.equal(
    participation.includes("revokeActiveParticipationTokens"),
    false,
  );
  assert.equal(
    participation.includes('rpc("store_secure_access_token"'),
    false,
    "acceptance issuance must not use store_secure_access_token (keeps old active token)",
  );

  const rotate = sliceFunction(
    baseline,
    "CREATE OR REPLACE FUNCTION public.rotate_participation_cancellation_token",
    [
      "CREATE OR REPLACE FUNCTION public.stage_participation_access_recovery_token",
    ],
  );
  assert.match(rotate, /SECURITY DEFINER/);
  assert.match(rotate, /SET search_path TO 'public'/);
  assert.match(rotate, /auth\.uid\(\) IS NULL/);
  assert.match(rotate, /has_rbac_permission\('cancellations\.manage'\)/);
  assert.match(rotate, /has_rbac_permission\('applications\.decide'\)/);
  assert.match(
    rotate,
    /status IS DISTINCT FROM 'accepted'::public\.application_status/,
  );

  const revokeAt = rotate.search(
    /UPDATE\s+public\.secure_access_tokens\s+SET\s+revoked_at\s*=\s*now\(\)/,
  );
  const insertAt = rotate.search(/INSERT\s+INTO\s+public\.secure_access_tokens/);
  assert.ok(revokeAt >= 0, "rotation revokes previously active tokens");
  assert.ok(insertAt > revokeAt, "revoke precedes insert inside one function body");
  assert.match(
    rotate,
    /pending_activation\s*=\s*false\s+AND\s+revoked_at\s+IS\s+NULL/,
  );

  assert.match(
    rotate,
    /REVOKE ALL ON FUNCTION public\.rotate_participation_cancellation_token\(uuid,text,timestamp with time zone\) FROM PUBLIC, anon, authenticated, service_role;/,
  );
  assert.match(
    rotate,
    /GRANT EXECUTE ON FUNCTION public\.rotate_participation_cancellation_token\(uuid,text,timestamp with time zone\) TO authenticated;/,
  );
  assert.equal(
    /GRANT\s+(SELECT|INSERT|UPDATE|DELETE|ALL)\s+ON\s+TABLE\s+public\.secure_access_tokens/i.test(
      rotate,
    ),
    false,
    "rotation must not grant table privileges",
  );

  assert.match(statusMail, /ensureParticipationCancellationToken/);
  assert.match(
    statusMail,
    /Teilnahme-Link konnte nicht erstellt werden/,
  );
  assert.match(statusMail, /releaseStatusEmailSend/);
  const failClosed = statusMail.slice(
    statusMail.indexOf("if (!participationUrl)"),
    statusMail.indexOf("const variables = applicationVariables"),
  );
  assert.match(failClosed, /releaseStatusEmailSend/);
  assert.match(failClosed, /sent: false/);
  assert.equal(
    failClosed.includes("getEmailProvider().send"),
    false,
    "RPC/token failure must not send the acceptance mail",
  );

  assert.match(recovery, /createServiceRoleClient\(/);
  assert.match(recovery, /rpc\(\s*"revoke_secure_access_token_by_hash"/);
  assert.equal(recovery.includes('.from("secure_access_tokens")'), false);
  assert.match(recoveryMigration, /SECURITY DEFINER/);
  assert.match(
    recoveryMigration,
    /GRANT EXECUTE ON FUNCTION public\.revoke_secure_access_token_by_hash/,
  );
  assert.match(recoveryMigration, /TO service_role;/);
});

test("rotate RPC replaces an already-active token instead of keeping it", () => {
  const participation = read("src/lib/cancellations/participation-token.ts");
  const baseline = read(
    "supabase/migrations/20261120120000_production_baseline_reconciliation.sql",
  );
  const storeFn = sliceFunction(
    read(
      "supabase/migrations/20260831220000_rbac_security_definer_hardening.sql",
    ),
    "CREATE OR REPLACE FUNCTION public.store_secure_access_token",
    ["CREATE OR REPLACE FUNCTION public.decide_cancellation_request"],
  );
  const rotate = sliceFunction(
    baseline,
    "CREATE OR REPLACE FUNCTION public.rotate_participation_cancellation_token",
    [
      "CREATE OR REPLACE FUNCTION public.stage_participation_access_recovery_token",
    ],
  );

  assert.match(
    storeFn,
    /IF v_existing IS NOT NULL THEN\s+RETURN v_existing;/s,
    "legacy store keeps the existing active hash",
  );
  assert.equal(
    /IF v_existing IS NOT NULL THEN\s+RETURN v_existing;/s.test(rotate),
    false,
    "rotate must not short-circuit on an existing active token",
  );
  assert.match(participation, /generateSecureAccessToken\(\)/);
  assert.match(participation, /hashSecureAccessToken\(token\)/);
  assert.match(
    participation,
    /if \(error\) \{\s*console\.error\("rotate_participation_cancellation_token failed"/s,
  );
  assert.match(
    participation,
    /return null;/,
  );
  assert.match(
    participation,
    /return buildParticipationUrl\(token\);/,
  );
});
