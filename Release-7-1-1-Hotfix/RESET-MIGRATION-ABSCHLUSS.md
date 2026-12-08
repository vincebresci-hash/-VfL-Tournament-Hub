# Release 7.1.1 Hotfix – Reset-Migration Abschlussbericht

**Stand:** 2026-12-08 · **STOP – finale Owner-Abnahme abwarten**

Exact HEAD: `cb74b63e17ae7e2a90bfb65c438e301942c9d2b6` (`cb74b63`)  
Immutable Preview: https://vf-l-tournament-2thwzyfk8-briefscan-s-projects.vercel.app  
Vercel: `dpl_HmXgQTtZFKc7sM9TnfMnBsU4iXcZ` · Ready · Commit `cb74b63`  
Branch alias: https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151

---

## Phasen-Ergebnis

| Phase | Status |
|---|---|
| 1 Absicherung (Backup, Diff, Remote-Stand, Rollback) | **PASS** |
| 2 Migration apply (nur freigegebene Datei) | **PASS** |
| 3 Reset-Abnahme vorbereiten | **PASS** (Prep) · Owner **OWNER-PENDING** |
| 4 Design + CI + Preview + Docs | **PASS** |

## Migration

- Datei: `20261208160000_release_7_1_1_helper_reset_live_match.sql`
- Remote `ogopebvpojuvheimzged`: **applied** (local=remote)
- RPC + Grants: service_role only · SECURITY DEFINER · search_path=public
- Inventory unverändert; U7/U15 Live **nicht** auto-reset
- Backup: `release-7-1-1-hotfix-reset-mig-20261208-183522.dump` · SHA-256 `8F114CD3C2EAC8EE8A3F6770492EB2189E315FFA2219DFB91B74304615C5CC97`
- Rollback: `DROP FUNCTION IF EXISTS public.helper_reset_live_match_to_unplayed(text, uuid, integer);`

## Shared DB / Production-Impact

Preview ≡ Production Schema. Apply hat die Function in Production verfügbar gemacht. Laufende Prod-App ohne Helper-Reset-Call: **keine Verhaltensänderung**. Prod Smoke `/` `/turniere` `/admin/login` → 200.

## Owner-Abnahmen (erhalten)

| Thema | Status |
|---|---|
| PDF / Bambini / Turnierbilder | **PASS** (unverändert) |
| PDF-Matrix | **14/14 PASS** |
| Helfer-P0 Crash-Fix | **PASS** |
| Public/Admin/Club Light bei OS Dark | Fix erhalten · Owner-Visual **OWNER-PENDING** |
| Helfer Dark-Polish (scoped tokens) | Code **PASS** · Owner-Visual **OWNER-PENDING** |
| Spiel-Reset | RPC ready · Owner-Test **OWNER-PENDING** (`RESET-OWNER-ABNAHME-PREP.md`) |
| U7/U15 Fehlstarts | **OWNER-PENDING** separate Korrektur |

## CI am Exact HEAD `cb74b63`

| Check | Status |
|---|---|
| Type check, lint, build and Node CL tests | **pass** |
| Disposable PostgreSQL 17 contract tests | **pass** |
| Local Supabase inbox SQL tests | **pass** |
| e2e (inkl. 7.1 Helper/Reset + CL full) | **pass** |
| Vercel Preview | **pass** Ready |

## Nicht ausgeführt (Constraints)

Kein Merge · kein Produktionsdeployment · keine weiteren Migrationen · keine sonstigen produktiven Datenänderungen · keine U13-Feldkorrektur · kein Start 7.1.2 · kein Auto-Reset U7/U15.

## Nächster Schritt

**STOP.** Finale Owner-Abnahme Design + Reset (isolierte Testdaten) und optionale U7/U15-Korrektur abwarten.
