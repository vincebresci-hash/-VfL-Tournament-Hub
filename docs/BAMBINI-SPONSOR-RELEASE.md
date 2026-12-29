# Bambini sponsor presentation — release preparation

Status: **draft / not applied to production**. Owner approved preparation, not a production migration or merge.

## Immutable migration

- File: `supabase/migrations/20261229025540_bambini_sponsor_ci_candidate.sql` (filename emitted by `supabase migration new bambini_sponsor_ci_candidate` in GitHub CI).
- SHA-256: `8f8f460be63abdad3cbb851c323b99cf60f380bb817b2b7d38306ad3a5b79134`.
- Identical bytes to the SQL executed by the isolated database and browser tests on `70c4ef6912419cddbde700b9dbbb52b29e0122fd`. The original top-of-file candidate comment is deliberately retained to preserve this exact fingerprint.
- Previous exact-head E2E run 52438751037: success. Champions League run 52438751072: success. Earlier CLI artifact 18108932722 contained the byte-identical file. The temporary per-run migration materialization is removed; the normal local migration chain now consumes the fixed file.
- No changes to existing scores, schedule, helper tokens, existing goal ticker or WAF. Adds one field-scoped table with RLS and narrowly scoped RPCs. Existing production remains compatible before the app deploy because the new objects are additive.

## Release gate

1. Confirm this exact revision, current main and current production SHA; complete both fresh CI workflows and preview build. Review the isolated migration ledger and advisor findings (including any new Bambini findings). No prod load test.
2. Before any production change, obtain separate owner approval, check active tournaments and protect live event operations. Reconfirm current DB migration tip is `20261228214448`, candidate objects absent, and exact SQL fingerprint.
3. Apply only the reviewed new migration, verify migration history and RLS / RPC privileges, with no synthetic writes to actual tournaments. A separate merge approval is needed before promoting app code.
4. Squash-merge exact fully verified head; verify production deployment READY, alias, smoke responses and protected helper access; inspect logs without new real helper links or score writes. Stop on any drift, unexpected findings, or error; never automatically roll back.
   
Production read-only preflight on 2026-12-29: previous migration tip matched; candidate table and public RPC absent; existing helper-session RPC and dependency tables present; Production READY at `529f6f2fcfb0f0fdd1475c486af1b93fdbb37885`. Recheck before actual release.

The cache withdrawal fix covers direct UUID live routes and their origin snapshot requests. Existing CDN 15-second cache and spectator refresh cadence are retained (no additional regular spectator requests). Existing already-displayed or edge-cached information cannot be instantly removed from viewers.
