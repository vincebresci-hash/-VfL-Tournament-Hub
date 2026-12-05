# Release 7.1 – Testmatrix

Stand: 2026-03-05

## Ebenen

| Ebene | Tooling | Wann |
|-------|---------|------|
| Contract/Unit | `node --test` + `*-checks.ts` | jede Phase |
| PG/RLS | isolierte Postgres / CI scripts | ab B (Tokens/Messages) |
| Concurrency | Node/PG Doppel-Finish | B, F |
| Playwright DTM | `e2e/` localhost only | A UI smoke, F full |
| Real Browser Screenshots | Playwright capture (kein reines HTML-Fixture) | F |
| Regression | bestehende `test:cl-*`, `test:release7*`, Nav, KO, Schedule | F |

## Formate

| Format | A HQ | B Score | C Time | D Conflict | E Msg | F E2E |
|--------|------|---------|--------|------------|-------|-------|
| Classic groups-knockout | x | x | x | x | x | x |
| Classic round-robin | x | x | x | x | x | x |
| Champions League 18 Teams / 3 Felder | x | x | x | x | x | **Pflicht-Sim** |
| Bambini (no scoring) | x | status/time/msg only | x | limited | x | x |

## Phase A

- HQ lädt Metriken (live/scheduled/completed, Felder)
- Connection-Status + Polling-Fallback sichtbar/testbar
- Responsive Breakpoints Desktop/Tablet/Mobile
- RBAC: ohne schedule/tournaments view → 403/redirect
- Design-Tokens VfL vorhanden (checks)

## Phase B

- Issue → QR/Link → Exchange → Cookie → URL ohne Token
- Revoke / Renew / Disable-all
- Hash-only in DB
- Field-scope: anderes Feld blocked
- Interim auf Live-Page sichtbar; Standings unverändert bis Finish
- Finish atomar + idempotent; row_version conflict
- Bambini: keine Score-UI / keine Score-RPC
- Completed lock; Reopen ≠ reactivate revoked
- Rate-limit / CSRF negativtests
- Kein service_role im Client-Bundle (grep/check)

## Phase C

- planned vs predicted vs actual Display (Europe/Berlin)
- Pause akkumuliert; Countdown server-based
- Knock-on predictions; kein Auto-Shift ohne Confirm
- Nie Auto-Move live/completed

## Phase D

- Critical/Warning/Hint Regeln
- Preview ohne Apply
- Confirm + Revalidate + Audit
- Verbotene Actions rejected

## Phase E

- CRUD + Preview + Publish + Withdraw + Pin + Expiry
- Public API leak-test (helpers/fields nie öffentlich)
- Auto-draft delay nicht published
- Realtime nur public published

## Phase F – Gates (alle grün für technisches GO)

1. `tsc --noEmit` / project typecheck
2. `eslint`
3. `next build`
4. Unit/Contract suite 7.1 + Regression 6.x/7.0.x
5. PG/RLS suite
6. Concurrency suite
7. Playwright DTM (localhost)
8. Realtime smoke
9. Audit payload scrub check
10. Browser screenshots Desktop/Tablet/Mobile (echte App, nicht nur Fixture)

## Isolierung

- Playwright/Config: nur localhost; Remote-Supabase in CI verweigert (bestehende Policy)
- Keine Tests gegen Prod-Daten mutierend
