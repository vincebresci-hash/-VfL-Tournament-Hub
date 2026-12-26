# Performance – Release 7.1.2

## Principle

**Pure algorithmic optimizer** in-process (TypeScript). No paid AI APIs without separate freigabe.

## Budgets (proposed)

| Operation | Target |
|---|---|
| Readiness compute (≤200 matches) | < 50 ms server |
| Quality score | < 50 ms |
| Optimizer preview default caps | ≤ 250 ms or ≤ 5k iterations (whichever first) |
| Apply path | Dominated by DB RPCs; preview hash revalidate once |

## Techniques

- Reuse single conflict/time model pass for B+C+D
- Freeze immovable matches early
- Cap neighborhood size; deterministic seed
- No new Realtime channels required for optimizer
- Avoid N+1 admin queries on overview — batch tournament summaries

## Monitoring

Phase implementation may add debug timings behind admin-only flag; no PII.
