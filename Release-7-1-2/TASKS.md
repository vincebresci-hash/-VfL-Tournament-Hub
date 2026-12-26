# Tasks – Phase 0 inventory & Phase 1 entry

## Phase 0 checklist

- [x] Verify main + Production baseline (merge `a8c42f4`, deploy `8468446709`, tip `20261210150000`)
- [x] Working tree / branches noted (`feat/release-7-1-smart-tournament-control` historical; new `feature/release-7-1-2-smart-tournament-management`)
- [x] Create feature branch from freigegebenes main (`dcbacfc…`)
- [x] Analyze Release-7-1 / 7.1.1 docs patterns
- [x] Inventory Admin routes, components, permissions
- [x] Dashboard + tournament overview
- [x] Match control + Helper management (reuse map)
- [x] Public live + QR (out of mutation scope; deep-link only)
- [x] Schedule generators ×4 formats
- [x] DB model / publish workflow / tip
- [x] Team substitution + application/absagen baseline
- [x] Existing tests/regression coverage
- [x] Scope without DB migration documented
- [x] Docs set under `Release-7-1-2/`
- [ ] Owner architecture freigabe ← **STOP here**

## Recommended Phase-1 entry point

**Module A only:**

1. Add sidebar nav item „Turniersteuerung“ in `admin-navigation.ts` (permission: `tournaments.view` or stricter `schedule.manage` — Owner choice at freigabe; default proposal `tournaments.view` for visibility + manage for actions).
2. Add Dashboard quick action linking to overview.
3. New overview page listing tournaments with deep-link to existing `/admin/turniere/[id]/steuerung`.
4. Optional readiness placeholder chip (`unknown` until Module B) — no fake green.
5. **No** Helper/Control logic changes; **no** migrations; **no** optimizer.

Exit: unit nav checks + manual smoke; STATUS update; still no merge/prod.

## Later phases

See MASTER-PLAN.md phases 2–7.

## Phase 1 (Module A) – done 2026-12-11

- [x] Docs clarifications (date, full quick actions, atomic apply, freeze live/paused/finished)
- [x] A1 Dashboard quick actions
- [x] A2 Turniere list shared actions
- [x] A3 Sidebar Turniersteuerung
- [x] A4 `/admin/steuerung` central control
- [x] A5 Public vs helper QR distinction
- [x] A6 Readiness stub only
- [x] Local typecheck/lint/build + Module A checks + helper/HQ regression
- [x] Owner Phase-1 freigabe — visual **7/7 PASS** (`17f1360` / docs `77818c2` / Preview `8474464755`)
- [x] Module B — readiness engine + UI (Phase 2)
- [ ] Owner Phase-2 review ← **STOP**
- [ ] Module C — not started
