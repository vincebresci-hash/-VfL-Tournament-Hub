# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD: *(nach Design-Fix-Push setzen)*  
Immutable Preview: *(ID-verifiziert nach Deploy)*  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app

Vorheriger grüner Stand (vor Admin-CSS-Fix): HEAD `ada27f0` · E2E **PASS** · Preview `dpl_E7AQ3EmyhvLzCNxA1XRuX2YeAaco` / `jjyz79spg`.

## Fortschritt

| Phase | Status |
|---|---|
| PDF/Bambini/Bilder Owner | **PASS** |
| P0 Helfer public-client + fail-closed | **PASS** |
| Admin-Design-Regression Fix | **PASS** (Code; CI pending) |
| Helfer-UI Design-Finish (scoped) | **PASS** |
| Spiel zurücksetzen | **PASS** (Code; Migration Freigabe-pflichtig) |
| CI Exact HEAD | **PENDING** |
| Immutable Preview | **PENDING** |
| Owner-Abnahme | **OWNER-PENDING** |

## Ursache Admin-Regression

`77fa58a` globals.css: globale Dark-Mode-`:root`-Overrides + `color-scheme: light dark`.  
Fix: Helper-Dark nur unter `[data-helper-theme]`; Admin bleibt light.

## Migration

`20261208160000_release_7_1_1_helper_reset_live_match.sql` — lokal/CI ok, **kein Prod/Preview-Apply ohne Freigabe**.

## Constraints

Kein Prod-Merge/Deploy. Keine produktive Migration ohne Freigabe. Keine produktiven Datenänderungen. Kein Start 7.1.2.
