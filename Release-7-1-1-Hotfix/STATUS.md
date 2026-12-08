# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD: `6ed083ddf7e48d8fe0498a6f9bf2e40f86a82283` (`6ed083d`)  
Immutable Preview: https://vf-l-tournament-q4vwoepyj-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_G3jm9zyPSDfyXsza4JMd2HQruNaq` (Commit `6ed083d`, Preview Ready)  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app

## Fortschritt

| Phase | Status |
|---|---|
| PDF/Bambini/Bilder Owner | **PASS** |
| P0 Helfer public-client + fail-closed | **PASS** |
| Globale Design-Regression Fix (Public + Admin + Club) | **PASS** |
| Helfer-UI Design-Finish (scoped) | **PASS** |
| Spiel zurücksetzen | **PASS** (Code/CI; Preview-RPC **BLOCKED** ohne Migration) |
| CI Exact HEAD `6ed083d` | **PASS** (Typecheck/Lint/Build, Postgres, Inbox, E2E, Vercel) |
| Immutable Preview ID-verify | **PASS** `dpl_G3jm9zyPSDfyXsza4JMd2HQruNaq` / `q4vwoepyj` |
| Owner-Abnahme | **OWNER-PENDING** |

## Ursache Design-Regression

`77fa58a` `globals.css`: globale Dark-Mode-`:root`-Overrides + `color-scheme: light dark` → Public-Turnierkarten, Admin, Club unlesbar bei OS Dark.  
Fix: Tokens wieder light wie vor `77fa58a`; Helper-Dark nur unter `[data-helper-theme]`.

## Migration

`20261208160000_release_7_1_1_helper_reset_live_match.sql` — lokal/CI ok, **kein Prod/Preview-Apply ohne Freigabe**.

## Constraints

Kein Prod-Merge/Deploy. Keine produktive Migration ohne Freigabe. Keine produktiven Datenänderungen. Kein Start 7.1.2.
