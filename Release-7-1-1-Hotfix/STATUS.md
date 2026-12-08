# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD: *(wird nach CI/Preview-Pin gesetzt)*  
Immutable Preview: *(pending redeploy nach Helper-Dark-Polish)*

## Fortschritt

| Phase | Status |
|---|---|
| PDF/Bambini/Bilder Owner | **PASS** (erhalten) |
| P0 Helfer public-client + fail-closed | **PASS** (erhalten) |
| Globale Design-Regression Fix (Public + Admin + Club) | **PASS** (erhalten) |
| Helfer-UI Dark-Polish (scoped `--helper-*`) | **PASS** (Code; Owner-Visual pending) |
| Reset-Migration Apply (bedingt freigegeben) | **PASS** `20261208160000` remote |
| Spiel zurücksetzen Prep | **PASS** Prep · Owner **OWNER-PENDING** |
| PDF-Matrix 14/14 | **PASS** (bestätigt) |
| CI Exact HEAD | **PENDING** (dieser Tip) |
| Immutable Preview | **PENDING** |
| Owner-Abnahme Design + Reset | **OWNER-PENDING** |
| U7/U15 Fehlstart-Korrektur | **OWNER-PENDING** (nicht auto-reset) |

## Migration

`20261208160000_release_7_1_1_helper_reset_live_match.sql` — **applied** auf shared DB `ogopebvpojuvheimzged` nach bedingter Freigabe.  
Backup: `release-7-1-1-hotfix-reset-mig-20261208-183522.dump` · SHA-256 `8F114CD3…C5CC97`.  
Details: `RESET-MIGRATION-APPLY.md`.

## Constraints

Kein Prod-Merge/Deploy. Keine weiteren Migrationen. Keine sonstigen produktiven Datenänderungen. Kein Auto-Reset U7/U15. Kein Start 7.1.2.
