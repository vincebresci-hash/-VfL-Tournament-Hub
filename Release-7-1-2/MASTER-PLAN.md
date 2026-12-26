# Release 7.1.2 – Master Plan

Stand: 2026-12-11 (Phase 0)  
Branch: `feature/release-7-1-2-smart-tournament-management`  
Base: `dcbacfc65300394947559625533e558f5d613aeb` (freigegebenes `main`)  
Production code: Merge `a8c42f4058dfecbdb2b36c6166b60bed0953c83a` · Deploy `8468446709`  
Tip: `20261210150000` · Shared DB: `ogopebvpojuvheimzged` (READ-ONLY for this release until freigabe)

## Ziel

Admin-Werkzeuge für **vorbereitende und laufende Turnierqualität**: zentrale Steuerung, Readiness, spielplan-optimierende Vorschläge, Qualitätsanalyse und Teamersatz — ohne die produktive 7.1.1 Live-/Helper-Steuerung zu ersetzen oder zu destabilisieren.

## Beziehung zu 7.1 / 7.1.1

| Release | Scope |
|---|---|
| **7.1** | Control HQ, Helper-QR, Interim≠Official, Zeitpredictions, Konflikt-Assistent, Live-Messages |
| **7.1.1** | Bambini PDF modes + mobile live overlap hotfix (PRODUCTION LIVE) |
| **7.1.2** | Smart **Management** (plan/readiness/quality/substitute) — **reuses** Control HQ + Helper **as-is** |

Nicht-Ziele: Arena/TV (7.2), bezahlte KI, Auto-Start/Finish von Matches, produktive Plan-Regens ohne Confirm.

## Module A–E (Kurz)

1. **A – Steuerung UX:** Dashboard-Quick-Actions, Turnierliste, Sidebar „Turniersteuerung“, zentrale Control-Page → wraps existing `/admin/turniere/[id]/steuerung` + `TournamentControlHq` / `TournamentQuickControl`.
2. **B – Readiness:** Deterministische Ampel aus vorhandenen Lifecycle-/Plan-/Conflict-/Helper-Signalen; `unknown` wenn Daten unzuverlässig; kritische Konflikte nie als „grün“ maskieren.
3. **C – Schedule Optimizer:** Pure TS Engine; Hard Constraints + Soft Goals; Preview → Confirm → Apply; concurrency-safe; Bambini dual-3v3 + CL specials.
4. **D – Quality 0–100:** Score + Team-Breakdown aus denselben Constraint-Signalen wie C/B.
5. **E – Substitute:** Absage/Ersatz ohne Full-Regen wenn Pairings/Slots lokal patchbar; Partial-Optimize + Republish-Surfaces konsistent mit bestehendem Publish-Workflow.

## Phasen 1–7 (Delivery)

| Phase | Inhalt | Exit |
|---|---|---|
| **0** | Architecture & inventory (dieser Ordner) | Owner Review |
| **1** | Module A – Navigation, Dashboard quick actions, zentrale Steuerung (reuse only) | Unit + smoke; STATUS |
| **2** | Module B – Readiness engine + UI badges | Pure checks + admin UI; STATUS |
| **3** | Module C – Optimizer core (preview only; no auto-apply) | Pure algorithm checks all 4 formats; STATUS |
| **4** | Module C apply path + concurrency + audit surfaces | Isolated apply tests; STATUS |
| **5** | Module D – Quality scoring + breakdown UI | Score regression fixtures; STATUS |
| **6** | Module E – Substitute + partial optimize + republish | Workflow tests; STATUS |
| **7** | Abnahme / Preflight / Gate / Preview Owner | GO/NO-GO — **wait freigabe** |

Keine Phase darf Prod-Deploy, Merge oder DB-Push auslösen ohne separate Freigabe.

## Inventar-Kern (Ist, freigegebenes main)

Siehe [ARCHITECTURE.md](./ARCHITECTURE.md) und [TASKS.md](./TASKS.md). Highlights:

- Control HQ bereits produktiv: `TournamentControlHq`, conflicts, time predictions, helper tokens
- Sidebar hat **noch kein** „Turniersteuerung“-Item (nur Dashboard / Turniere / …)
- Competition formats: `round-robin` | `groups-knockout` | `champions-league` | `bambini`
- Plan preview/apply: `src/lib/schedule/plan-preview.ts` (+ apply checks) — Bambini partly via separate paths
- Conflict detector: `src/lib/control/conflicts/*` (critical/warning/hint)
- Absagen-UI vorhanden (`/admin/absagen`); kein dedizierter „substitute-without-regen“-Optimizer
- Tip migration: `20261210150000` — Phase 0 schlägt Migrationen nur vor, wendet keine an

## Architekturentscheidungen (Phase 0)

1. **Reuse first:** Module A ist Navigation + Aggregation um 7.1.1 Control/Helper — keine zweite Statusmaschine.
2. **Pure algorithmic optimizer** in `src/lib/schedule/optimize/` (neu) — kein LLM, keine bezahlten APIs ohne Freigabe.
3. **Readiness & Quality** lesen dieselben pure Models (conflicts, timetable rest, lifecycle) — eine Wahrheitsquelle.
4. **Preview-before-save** für alle mutierenden Optimizer-/Substitute-Writes; Optimistic concurrency (`row_version` / existing apply guards).
5. **Additive DB only if required** — Prefer JSON/config columns or reuse existing tables; propose migrations in docs, never apply in Phase 0–6 without freigabe.
6. **VfL Design System** erhalten (`brand-yellow` / `brand-blue` / navy / AdminPanel shells).

## Was ohne DB-Migration möglich ist

- A: Nav + Dashboard links + overview page aggregating Control HQ models
- B: Readiness computed server-side from existing match/lifecycle/helper fields
- C preview: pure TS on loaded matches/config (no persist)
- D: Score from same inputs as B/C
- E partial: in-memory patch plans + existing apply/publish actions if payloads fit current schema

## Mögliche Migrationen (nur Vorschlag)

| Need | Proposal | When |
|---|---|---|
| Persist optimizer settings (pause min, soft weights) | Additive `tournaments.optimizer_settings jsonb` OR reuse league config JSON | Only if Phase 3 UI needs durable prefs |
| Audit trail for optimize/substitute applies | Extend existing control audit / new `tournament_plan_events` | Phase 4/6 if Confirm+Audit required beyond logs |
| Explicit substitute mapping | Optional `participant_replacements` table | Only if E cannot use existing participant/application rows |

**Keine Migration in diesem Branch ohne Owner-Freigabe + separates Preflight.**

## Abschluss Phase 0

Owner review of this plan → Freigabe Phase 1 entry (Module A).  
**STOP until freigabe.**

## Owner freigabe clarifications (binding, 2026-12-11)

1. **Dashboard quick actions** are the full agreed per-tournament action set (Spielsteuerung, Helferzugänge, Helfer-QR, Public Live, Live-Link kopieren, Public QR, Spielplan, Spielplan-PDF, Öffnen, Bearbeiten, Bewerbungen) — **not** only a single link to Control HQ.
2. **Later optimizer/substitute persists must be fully atomic** (all-or-nothing). No partial persist. If existing apply mechanisms cannot guarantee atomicity, propose a safe solution separately for Owner freigabe (document only until then).
3. **Optimizer must never alter** finished (completed), live, or paused matches (including kickoff/field moves via optimize).
4. Documentation date for Phase 0/1 planning: **2026-12-11**.

