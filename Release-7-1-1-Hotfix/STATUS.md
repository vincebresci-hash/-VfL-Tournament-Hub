# Release 7.1.1 Hotfix – Status

Branch: `fix/release-7-1-1-hotfix-bambini-pdf-modes`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Exact HEAD: `ed290af2b0700623bbe5f83454934e40cbd84398` (`ed290af`)  
Immutable Preview: https://vf-l-tournament-c9te2l1os-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_2ExrScoyrR8B4aBGH4NgLGWhuETa` (Commit `ed290af`, Preview Ready)  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app

Design-Fix-Code-Baseline (gleiche App, ohne Docs-Tip): `6ed083d` · Preview `dpl_G3jm9zyPSDfyXsza4JMd2HQruNaq` / `q4vwoepyj`

## Fortschritt

| Phase | Status |
|---|---|
| PDF/Bambini/Bilder Owner | **PASS** |
| P0 Helfer public-client + fail-closed | **PASS** |
| Globale Design-Regression Fix (Public + Admin + Club) | **PASS** |
| Helfer-UI Design-Finish (scoped) | **PASS** |
| Spiel zurücksetzen | **PASS** (Code/CI; Preview-RPC **BLOCKED** ohne Migration) |
| CI Exact HEAD `ed290af` | **PASS** |
| Immutable Preview ID-verify | **PASS** `dpl_2ExrScoyrR8B4aBGH4NgLGWhuETa` / `c9te2l1os` |
| Owner-Abnahme | **OWNER-PENDING** |

## Ursache Design-Regression

`77fa58a` `globals.css`: globale Dark-Mode-`:root`-Overrides + `color-scheme: light dark` → Public-Turnierkarten, Admin, Club unlesbar bei OS Dark.  
Fix: Tokens wieder light wie vor `77fa58a` (`3c69fc7`); Helper-Dark nur unter `[data-helper-theme]`.

## Migration

`20261208160000_release_7_1_1_helper_reset_live_match.sql` — lokal/CI ok, **kein Prod/Preview-Apply ohne Freigabe**.

## Constraints

Kein Prod-Merge/Deploy. Keine produktive Migration ohne Freigabe. Keine produktiven Datenänderungen. Kein Start 7.1.2.
