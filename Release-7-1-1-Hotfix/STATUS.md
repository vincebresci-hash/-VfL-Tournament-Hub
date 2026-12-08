# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD: `cb74b63e17ae7e2a90bfb65c438e301942c9d2b6` (`cb74b63`)  
Immutable Preview: https://vf-l-tournament-2thwzyfk8-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_HmXgQTtZFKc7sM9TnfMnBsU4iXcZ` (Commit `cb74b63`, Preview Ready)  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app

## Fortschritt

| Phase | Status |
|---|---|
| PDF/Bambini/Bilder Owner | **PASS** (erhalten) |
| P0 Helfer public-client + fail-closed | **PASS** (erhalten) |
| Globale Design-Regression Fix (Public + Admin + Club) | **PASS** (erhalten) |
| Helfer-UI Dark-Polish (scoped `--helper-*`) | **PASS** (Code; Owner-Visual pending) |
| Reset-Migration Apply (bedingt freigegeben) | **PASS** `20261208160000` remote |
| Spiel zurücksetzen Prep | **PASS** Prep · Owner **OWNER-PENDING** |
| PDF-Matrix 14/14 | **PASS** |
| CI Exact HEAD `cb74b63` | **PASS** |
| Immutable Preview ID-verify | **PASS** `dpl_HmXgQTtZFKc7sM9TnfMnBsU4iXcZ` / `2thwzyfk8` |
| Owner-Abnahme Design + Reset | **OWNER-PENDING** |
| U7/U15 Fehlstart-Korrektur | **OWNER-PENDING** (nicht auto-reset) |

## Migration

`20261208160000_release_7_1_1_helper_reset_live_match.sql` — **applied** auf shared DB.  
Backup SHA-256 `8F114CD3C2EAC8EE8A3F6770492EB2189E315FFA2219DFB91B74304615C5CC97`.  
Details: `RESET-MIGRATION-APPLY.md` · Abschluss: `RESET-MIGRATION-ABSCHLUSS.md`.

## Constraints

Kein Prod-Merge/Deploy. Keine weiteren Migrationen. Keine sonstigen produktiven Datenänderungen. Kein Auto-Reset U7/U15. Kein Start 7.1.2.
