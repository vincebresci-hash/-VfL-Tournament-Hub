# Regression – Release 7.1.2 vs 7.1.1

## Freeze (must remain green)

- Control HQ + Helper token exchange + field RPCs
- Interim ≠ Official scoring; Bambini no-scoring
- Live public pages + mobile `#live-now` overlap fix
- Bambini PDF layout modes (7.1.1)
- Conflict assistant confirm+apply
- Time predictions / countdown
- Live messages audience separation
- Completed tournament match mutation lock

## Strategy

- Do not fork `buildControlHqModel` status machine
- Module A only links/aggregates
- Optimizer must not call finish/start/reset APIs
- Any schedule apply reuses guards in `plan-apply-checks` / row_version

## Suites to re-run before any merge freigabe

- `src/lib/control/*-checks.ts` (incl. helper-token, conflicts, CL sim)
- `e2e/release-7-1-control.spec.ts`
- `e2e/release-7-1-1-bambini.spec.ts`
- `e2e/admin-schedule.spec.ts` (as applicable)
