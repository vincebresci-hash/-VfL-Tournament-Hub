# Release 7.1.1 Hotfix – Final Release Gate

**Stand:** 2026-12-11 · Branch `fix/release-7-1-1-hotfix-bambini-pdf-modes` · PR #151  
**Verdict:** **RELEASE GO** — awaiting final Owner freigabe (merge/prod deploy)  
**Feature freeze:** BINDING · Owner visual acceptance **8/8 PASS**

---

## 1. Pins (do not confuse)

| Pin | Value | Role |
|---|---|---|
| **Exact Release / Acceptance Code HEAD** | `348309441f30e2bca87286bec3d145dad0ea14f5` (`3483094`) | Last **code** change (mobile section-gap fix). Frozen for release. |
| **PR-HEAD (docs tip before this gate commit)** | `cf756045bb5efd129e800fb61dd31cc7013ae7b8` (`cf75604`) | Last ChatGPT-verified tip; docs-only after `3483094`. |
| **Immutable Preview @ tip d117759** | `https://vf-l-tournament-9nw4eqzjc-briefscan-s-projects.vercel.app` | Deployment-ID `8467840674` |
| **Current Production** | `537ea3ea1abdee26f2ac870dba4abebe2d0cbd8b` (`537ea3e`) | Deployment-ID `8346678852` · `https://vf-l-tournament-65g4t09o9-briefscan-s-projects.vercel.app` |
| Shared DB | `ogopebvpojuvheimzged` | Preview ≡ Production |
| Remote migration tip | `20261210150000` | No pending unintended migrations for this release |

Docs-only commits after `3483094` do **not** change Acceptance Code.

---

## 2. Owner visual acceptance

| Item | Status |
|---|---|
| Final visual Owner acceptance | **8/8 PASS** (Owner binding) |
| Layouts / functions | **FROZEN** |
| Independent GitHub check (ChatGPT) | Acceptance `3483094` · PR-HEAD `cf75604` · E2E/Inbox/CL/Vercel PASS · Draft mergeable |

---

## 3. CI / regressions (reconfirmed 2026-12-11)

| Gate | Status |
|---|---|
| Type check, lint, build + Node CL | **PASS** |
| Local Supabase inbox SQL | **PASS** |
| Disposable PostgreSQL 17 | **PASS** |
| R7.0 E2E (×2 on tip) | **PASS** |
| Vercel Preview | **PASS** |
| PDF matrix | **14/14 PASS** (`artifacts/pdf/matrix-summary.json`) |
| Mobile DOM section-gap | **24/24 PASS** (`section-gap-overlap-report.json`) |
| Systemwide layout fixtures A/B/C/D | **PASS** (preserved) |
| Public live geometry | **PASS** |

PR: open · Draft · **MERGEABLE** · https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151

---

## 4. Productive data (READ-ONLY · no resets)

Artifact: `Release-7-1-1-Hotfix/artifacts/release-gate-match-inventory.json` (+ refreshed `productive-live-match-inventory.json`)

| Check | Result |
|---|---|
| Systemwide `status=live` | **0** |
| Unexpected started/paused leftovers (72h) | **0** |
| U13 test trio reset | **PASS** (3/3 `scheduled`, no `actual_started_at` / `paused_at`, live scores null) |
| U8 KO time correction | **4/4 PASS** (17:25 / 17:35 / 17:45 / 17:55 Berlin) |
| U14 KO date correction | **8/8 PASS** (all `2026-12-27` Berlin) |

### U13 test matches (reset confirmed)

| Match ID | Field | Status |
|---|---|---|
| `c304031e-e76c-4341-9cc1-de7433d5aa40` | Kreissparkasse Esslingen-Nürtingen Court | scheduled |
| `3fe310cd-75d6-4c5f-b613-72e9b2017dce` | Scaffidi Markisen Court | scheduled |
| `25b2964d-d3ff-4c29-819a-dfdf7b3e4477` | Dälken KLE Court | scheduled |

Tournament: `23050efa-5b9a-442b-bd73-5210c696beb4` · U13 – Kreissparkassen Next Generation Cup  
**No reset performed by this gate.** Team labels not readable via anon RLS (application IDs present in inventory probe).

---

## 5. Database & security

| Topic | Status |
|---|---|
| Remote tip `20261210150000` (multi-field helper join) | **PASS** (Migration-Report) |
| Pending unintended migrations | **NONE** for this release (app-only after tip) |
| Prod app `537ea3e` vs schema | **Compatible** (shared DB already has tip; new app is additive) |
| Multi-field grants + single-field BC | **PASS** (`MULTI-FIELD-HELPER-SECURITY.md` / Access / Migration-Report) |
| Session-bind / token validity / revoke / field auth | **PASS** (Session-Bind + Helper security docs + CI helper tests) |
| Realtime + independent match control | **PASS** (accepted multi-field / live regressions; not re-developed) |
| Backup availability | **PASS** — latest pre-multi-field dump present |
| Backup integrity | **PASS** — SHA-256 `BAA402C75740F5A50E163712A8A23A6D40EE5D2A273A6DCC05B7AA8822D916BC` ≡ Migration-Report; `pg_restore -l` TOC 775 · TABLE DATA **46** |
| Restorability | **PASS in isolation only** (listing/TOC; **no** restore into shared prod executed) |

Dump path: `%LOCALAPPDATA%\VFL-release-7-backup\db\release-7-1-1-hotfix-multi-field-mig-202612101516380.dump`

### Rollback strategies (documented · not executed)

| Layer | Action |
|---|---|
| **App** | Redeploy Production to `537ea3ea1abdee26f2ac870dba4abebe2d0cbd8b` / Deployment `8346678852` (or prior known-good Vercel Production deployment) |
| **DB** | Only if schema rollback required: restore from dated dump **in isolation first**; do **not** auto-migrate on deploy. Prefer forward-fix over drop of `tournament_helper_token_fields`. Revoke multi-field tokens before any destructive schema rollback. |

**Auto-migrate on Vercel deploy:** not configured (no `vercel.json` migrate hook; GitHub workflows migrate **local CI** stacks only).

---

## 6. Deployment preparation (NO execute)

### Planned sequence (Owner freigabe required)

1. Owner explicit freigabe: mark Draft PR ready → merge `fix/release-7-1-1-hotfix-bambini-pdf-modes` → `main` at **Exact Release HEAD `3483094`** (docs tip may be newer; code freeze remains `3483094`).
2. Confirm Vercel Production deploy of merged SHA (watch Deployment-ID).
3. Confirm **no** `supabase db push` / migration run (tip already `20261210150000`).
4. Post-deploy smokes (below).
5. If fail: App rollback to `8346678852` / `537ea3e`; DB untouched unless catastrophic schema issue.

### Post-deploy smoke tests

- [ ] Public Live U13 opens; no live leftovers; cards/layouts render (desktop + phone)
- [ ] Public schedule U8 KO clocks / U14 KO date still correct
- [ ] Helper single-field link still works
- [ ] Helper multi-field (if issued) field switch + independent score/clock
- [ ] Admin tournament load + PDF generate sample (Bambini + one CL)
- [ ] No unexpected `status=live` systemwide

### Impact

| Surface | Impact |
|---|---|
| Existing helper links | Remain valid (BC single-field + join backfill) |
| Published tournaments | App UI/layout + PDF improvements only; no data migration |
| Productive matches | No auto-start / no reset on deploy |

---

## 7. Prior Owner findings → fixes (frozen)

| Finding | Fix HEAD / note |
|---|---|
| Bambini plan/save + PDF modes | Early 7.1.1 hotfix commits · matrix 14/14 |
| U14 KO date wrong | Data correction · **8/8** verified |
| U8 KO kickoff times | Data correction · **4/4** verified |
| Multi-field helper / Realtime / overview | Multi-field migration `20261210150000` + UI · accepted |
| Public live logos/names / Ligaphase / vertical multi-live | Layout commits · Owner accepted |
| Side-by-side still on Prod / wrong next vertical | `f51b751` systemwide variants |
| VS optical polish | `bf202e2` folded into systemwide |
| Mobile „Weitere Spiele“ overlaps featured next | `3483094` · DOM 24/24 |

---

## 8. Final regression confirmation (not re-developed)

4 modes · Bambini no scoring · PDF 14/14 · U8/U14 schedule · single+multi helper · independent clocks/scores · ET/pens · public live/schedule · desktop/tablet/phone · L+D · logos · security/auth — **confirmed via prior acceptance + CI + read-only data checks**.

---

## 9. Remaining blockers

**None technical.** Only process blocker: **Owner final freigabe** to undraft/merge/deploy.

---

## 10. Owner freigabetext (copy)

> Ich freigebe Release 7.1.1 Hotfix zur Produktivstellung.  
> Exact Release HEAD: `348309441f30e2bca87286bec3d145dad0ea14f5` (`3483094`).  
> Owner-Visual 8/8 PASS · Feature Freeze · CI grün · PDF 14/14 · Mobile-DOM 24/24 · U13-Testspiele reset bestätigt · DB-Tip `20261210150000` · keine weiteren Migrationen/Resets.  
> Bitte Draft-PR #151 ready-for-review → Merge nach `main` → Production-Deploy ohne DB-Push.  
> Rollback-App-Ziel bei Bedarf: Production `537ea3e` / Deployment `8346678852`.

---

**STOP.** No merge · no prod deploy · no migrations · no data changes · no 7.1.2+.



---

## Production completion

**RELEASE 7.1.1 HOTFIX – PRODUCTION LIVE – FINAL PASS** · Merge `a8c42f4058dfecbdb2b36c6166b60bed0953c83a` · Deploy `8468446709` · URL `https://vf-l-tournament-hub.vercel.app` · See `PRODUCTION-LIVE.md`.

