# Release 7.1.2 – Architecture

Stand: 2026-12-11 (Phase 0)

## System boundaries

Same stack as 7.1.1: Next.js App Router + Supabase (shared Preview≡Prod project `ogopebvpojuvheimzged`). No second backend, no paid AI, no Presence service. Writes stay on Server Actions + SECURITY DEFINER RPCs with AuthZ.

## Production baseline verified

| Item | Value |
|---|---|
| Canonical prod | https://vf-l-tournament-hub.vercel.app |
| Merge SHA (code) | `a8c42f4058dfecbdb2b36c6166b60bed0953c83a` |
| Vercel Deploy | `8468446709` |
| Tip migration | `20261210150000` |
| Docs tip on main (branch base) | `dcbacfc65300394947559625533e558f5d613aeb` |

## Inventory map (reuse)

### Admin shell & permissions

- Shell: `AdminShell` + `AdminSidebar` ← `adminNavigationGroups` (`src/lib/admin-navigation.ts`)
- RBAC filter: `canSeeAdminNavItem` / permissions (`schedule.manage`, `results.manage`, `tournaments.manage`, …)
- Dashboard: `/admin` → `AdminDashboard` (quick actions already pattern; no „Turniersteuerung“ yet)
- Tournament list: `/admin/turniere`

### Central control (7.1.1 – REUSE FULLY)

- Route: `/admin/turniere/[id]/steuerung`
- UI: `TournamentControlHq`, `HelperTokenPanel`, `ControlTimePanel`, `ControlAssistantPanel`, `LiveMessagesPanel`
- Model: `buildControlHqModel` (`src/lib/control/control-hq-model.ts`)
- Quick control reuse: `TournamentQuickControl` (also on Ergebnisse)
- Helper: token hash-only, exchange cookie, field-scoped RPCs — **Module A must not fork this**

### Conflicts / time (feed Modules B/C/D)

- Detector: `src/lib/control/conflicts/detect-conflicts.ts` (critical / warning / hint)
- Solutions: `propose-solutions.ts` + `apply-plan.ts` (preview → confirm)
- Time: `time-predictions.ts`, `match-countdown.ts`

### Schedule generation (4 modes)

| Format | Primary modules |
|---|---|
| `round-robin` | `round-robin.ts`, `timetable.ts`, `plan-preview.ts` |
| `groups-knockout` | groups + `knockout.ts` / preview |
| `champions-league` | `league-phase.ts`, `league-knockout-*`, plan-preview CL mode |
| `bambini` | competition-config + PDF layout `bambini`; dual 3v3 specials in optimizer (new) |

Preview/apply: `plan-preview.ts`, `plan-preview-checks.ts`, `plan-apply-checks.ts`, competition-config save executor.

### Publish / lifecycle

- `tournament-lifecycle*` + `live_published_at` on tournaments
- Consistency: `schedule-consistency.ts`
- Edit locks: `tournament-edit-lock.ts`, completed-match mutation reject trigger (DB)

### Public live + QR

- Public live routes + `LivePageView` / `LiveMatchCard` (7.1.1 mobile fix frozen)
- Helper QR from Control HQ panel — out of scope for mutation in 7.1.2 except nav deep-links

### Applications / Absagen / substitute (Module E baseline)

- `/admin/bewerbungen`, `/admin/absagen`
- No dedicated partial-regen substitute engine today → Module E adds plan patching on top of participants + schedule apply

### Tests existing

- Pure checks under `src/lib/schedule/*-checks.ts`, `src/lib/control/*-checks.ts`
- E2E: `e2e/release-7-1-control.spec.ts`, `release-7-1-1-bambini.spec.ts`, `admin-schedule.spec.ts`, CL suites
- Regression gate: keep 7.1.1 live/helper/PDF green

## Module architecture

```
┌─────────────────────────────────────────────────────────┐
│ Admin UI (VfL DS)                                       │
│  Dashboard QA │ Turniere │ Sidebar „Turniersteuerung“   │
│  /admin/steuerung (overview) │ /turniere/[id]/steuerung │
└───────────────┬─────────────────────────┬───────────────┘
                │                         │
     ┌──────────▼──────────┐   ┌──────────▼──────────────┐
     │ Readiness (B)       │   │ Quality (D)             │
     │ pure status model   │   │ 0–100 + team breakdown  │
     └──────────┬──────────┘   └──────────┬──────────────┘
                │  shared signals         │
     ┌──────────▼─────────────────────────▼──────────────┐
     │ Signals: lifecycle · conflicts · timetable rest · │
     │ helper readiness · plan-preview warnings          │
     └──────────┬────────────────────────────────────────┘
                │
     ┌──────────▼──────────┐     ┌───────────────────────┐
     │ Optimizer (C)       │────▶│ Substitute (E)        │
     │ hard/soft · preview │     │ patch · partial opt   │
     └──────────┬──────────┘     └──────────┬────────────┘
                │ confirm+apply             │
                ▼                           ▼
         existing plan-apply / lifecycle publish / row_version
                │
                ▼
         Supabase (shared) — no silent writes
```

### Module A – surfaces

1. Sidebar item „Turniersteuerung“ → new overview route (proposed `/admin/steuerung` or `/admin/turniersteuerung`) listing tournaments with readiness chip + deep-link to existing `[id]/steuerung`.
2. Dashboard quick action „Turniersteuerung“ (permission-gated).
3. Tournament list row/card action → Control HQ.
4. **Do not** duplicate Helper/Live panels — embed/link only.

### Module B – readiness contract

Statuses (readable German labels in UI):

| Code | Meaning |
|---|---|
| `ready` | Hard checks pass; no critical conflicts |
| `attention` | Warnings only |
| `blocked` | Critical conflict / incomplete plan / missing fields |
| `unknown` | Insufficient or stale data — **never pretend green** |

Critical schedule conflicts from `detectConflicts` always force `blocked` (or `unknown` if detector inputs incomplete).

### Module C – optimizer placement

New pure package: `src/lib/schedule/optimize/` (proposed):

- `types.ts`, `hard-constraints.ts`, `soft-goals.ts`, `search.ts`, `preview.ts`
- Consumers: admin Server Actions (Phase 4) wrapping existing apply with confirm
- Must respect Bambini (no scoring assumptions), CL league+KO, dual-field 3v3 pairing rules (see SCHEDULE-OPTIMIZER.md)

### Module D – quality

- `src/lib/schedule/quality/` scoring pure functions
- Inputs = same constraint evaluations as C; output `{ score: 0–100, teams: [...] }`
- UI: panel on Control HQ and/or Spielplan page

### Module E – substitute

- Detect cancelled/replaced participant → map slots in existing matches
- If topology breaks (group size, CL cutoff) → escalate to controlled regen with preview
- Republish: reuse lifecycle publish + public live surfaces; never auto-email

## Concurrency & safety

- Reuse `row_version` / apply-plan conflict codes (`40001`)
- Optimizer apply: load → plan → revalidate → apply atomic where possible → abort on drift
- Never auto-start/reset/score; never touch completed locked matches without existing admin reset flows

## Design / UX

- Keep AdminPanel shells, navy sidebar, brand-yellow accents
- One job per section; readiness/quality as clear status, not dashboard clutter
- Mobile: Control HQ already responsive — overview must be list-first

## Performance

- Optimizer CPU-bound pure TS; bound search (time/iteration caps) — see PERFORMANCE.md
- No streaming LLM; no extra Realtime channels required for A–E (optional reuse LiveAutoRefresh on control pages only)

## Owner freigabe clarifications (binding, 2026-12-11)

1. **Dashboard quick actions** are the full agreed per-tournament action set (Spielsteuerung, Helferzugänge, Helfer-QR, Public Live, Live-Link kopieren, Public QR, Spielplan, Spielplan-PDF, Öffnen, Bearbeiten, Bewerbungen) — **not** only a single link to Control HQ.
2. **Later optimizer/substitute persists must be fully atomic** (all-or-nothing). No partial persist. If existing apply mechanisms cannot guarantee atomicity, propose a safe solution separately for Owner freigabe (document only until then).
3. **Optimizer must never alter** finished (completed), live, or paused matches (including kickoff/field moves via optimize).
4. Documentation date for Phase 0/1 planning: **2026-12-11**.

