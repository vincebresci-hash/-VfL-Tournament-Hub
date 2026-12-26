# Release 7.1.2 – Smart Tournament Management

**Phase:** Tournament operations (Module F + emergency)  
**Status:** **CANDIDATE B – FINAL PRODUCTION GATE – not issued**  
**Branch:** `feature/release-7-1-2-smart-tournament-management`  
**Base (freigegebenes main):** `dcbacfc65300394947559625533e558f5d613aeb`  
**Production baseline:** Merge `a8c42f4058dfecbdb2b36c6166b60bed0953c83a` · Deploy `8468525627` SHA `dcbacfc` · tip `20261210150000`  
**Phase-1 Owner visual:** **7/7 PASS** (`17f1360`)  
**Prod URL:** https://vf-l-tournament-hub.vercel.app

## What this release is

Admin-side **Smart Tournament Management** on top of frozen Release 7.1.1 Hotfix:

| Module | Focus |
|---|---|
| **A** | Dashboard quick actions, tournament list, sidebar „Turniersteuerung“, central control page — **reuse 7.1.1 Helper fully** |
| **B** | Automatic readiness check (readable statuses; unknown when unreliable; never mask critical conflicts) |
| **C** | Intelligent schedule optimization (hard rules, pauses, soft goals, Bambini dual 3v3, CL specials, preview-before-save) |
| **D** | Quality analysis 0–100 + team breakdown |
| **E** | Team substitute without needless regen + partial optimization + consistent republish |

## Hard safety (binding)

- Shared Production≡Preview Supabase — treat carefully  
- **NO** Production deploy · **NO** merge to main · **NO** Supabase DB push · **NO** remote migration without separate freigabe  
- **NO** productive data / auto starts / resets / score changes / real emails in automated tests  
- Full backward compatibility with **7.1.1**

## Docs in this folder

| Doc | Purpose |
|---|---|
| [MASTER-PLAN.md](./MASTER-PLAN.md) | Goals, phases 1–7, delivery sequence |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | System design, reuse map, module boundaries |
| [SCHEDULE-OPTIMIZER.md](./SCHEDULE-OPTIMIZER.md) | Module C algorithm contract |
| [QUALITY-SCORING.md](./QUALITY-SCORING.md) | Module D scoring model |
| [SECURITY.md](./SECURITY.md) | AuthZ, secrets, shared-DB rules |
| [TEST-MATRIX.md](./TEST-MATRIX.md) | Test strategy outline |
| [PERFORMANCE.md](./PERFORMANCE.md) | Pure TS optimizer, no paid AI |
| [REGRESSION.md](./REGRESSION.md) | 7.1.1 freeze must not break |
| [TASKS.md](./TASKS.md) | Phase-0 inventory + Phase-1 entry |
| [STATUS.md](./STATUS.md) | Current status |
| [PHASE-2.md](./PHASE-2.md) | Module B readiness |
| [PHASE-2-CORRECTIONS.md](./PHASE-2-CORRECTIONS.md) | Owner review corrections |
| [PHASE-2-ACCEPTANCE.md](./PHASE-2-ACCEPTANCE.md) | Final acceptance fix + U10 conflict report |
| [PHASE-2-CLOSE.md](./PHASE-2-CLOSE.md) | Phase 2 Owner acceptance + U10 field-fix re-verify |
| [PHASE-3.md](./PHASE-3.md) | Module C preview optimizer |
| [MODULE-F.md](./MODULE-F.md) | Helper KO control |
| [EMERGENCY-SCHEDULE.md](./EMERGENCY-SCHEDULE.md) | Substitution + partial ops |
| [ABNAHME.md](./ABNAHME.md) | Acceptance stub |
| [PRODUCTION-PREFLIGHT.md](./PRODUCTION-PREFLIGHT.md) | Preflight stub |
| [ROLLBACK.md](./ROLLBACK.md) | App/DB rollback notes |
| [FINAL-RELEASE-GATE.md](./FINAL-RELEASE-GATE.md) | Gate stub (Phase 0) |

## STOP

**RELEASE 7.1.2 – READY FOR FINAL PRODUCTION APPROVAL – STOP**

No merge · no prod deploy · no DB push · no optimizer apply.
