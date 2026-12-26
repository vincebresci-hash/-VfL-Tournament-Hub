# Security – Release 7.1.2

## Binding rules

- Shared DB Production≡Preview — **no** test writes to prod data
- **No** helper token / session / secret disclosure in docs, logs, tests, or UI copy
- **No** real emails in automated tests
- **No** Service-Role in browser; AuthZ on every new Server Action
- RLS / completed-match locks / RBAC must not be bypassed
- Optimizer/substitute applies require same permissions as schedule manage (`schedule.manage` / existing gates)

## Secrets

- Helper tokens remain hash-only at rest (7.1.1)
- Phase 0–7 docs must never paste live tokens, cookies, or `.env` values

## Threat notes for new modules

| Risk | Mitigation |
|---|---|
| Optimizer widens who can move matches | Gate with existing schedule permissions; audit confirm |
| Readiness greening hides conflicts | Critical → always blocked/unknown |
| Substitute swaps wrong identity | Confirm participant identity; preview diff of all touched matches |
| Preview env hits prod DB | Local/isolated tests only; no remote migration |

## Disclosure

If a future test needs helper exchange, use ephemeral local fixtures and redact artifacts (same as 7.1 helper checks).
