# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO PENDING CI – OWNER-ABNAHME AUSSTEHEND**

PDF/Bambini/Turnierbilder Owner-PASS bleiben. P0-Helfer-Fix bleibt. Neu auf dem Branch: Admin-Design-Regression-Fix, Helfer-UI Design-Finish (scoped), Spiel zurücksetzen. Details: `HELPER-P0-ABNAHME.md`, `STATUS.md`.

Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  
Exact HEAD / Immutable Preview: nach finalem Push in `STATUS.md`.

## Owner-Abnahmen

| Thema | Status |
|---|---|
| Admin-PDF Exporte / Matrix 14/14 | **PASS** |
| Bambini-Workflow | **PASS** |
| Turnierbilder | **PASS** |
| Helfer-P0 Crash-Fix | **PASS** (technisch) |
| Public + Admin + Club Design (OS Dark) | **OWNER-PENDING** (zentraler Fix bereit) |
| Helfer-UI Design-Finish | **OWNER-PENDING** |
| Spiel zurücksetzen | **OWNER-PENDING** (Preview-RPC **BLOCKED** ohne Migration) |

## Gate-Checkliste

| # | Gate | Status |
|---|---|---|
| PDF 14/14 | **PASS** |
| Admin-Design-Regression Fix | **PASS** Code / **PENDING** CI+Owner |
| CI Exact HEAD | **PENDING** |
| Immutable Preview | **PENDING** |
| Helper-Reset Preview | **BLOCKED** (Migration Freigabe) |

Kein Merge / kein Prod-Deploy / **keine Migration ohne Freigabe** / keine Prod-Datenänderungen / kein 7.1.2.
