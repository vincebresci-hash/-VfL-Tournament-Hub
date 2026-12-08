# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – OWNER-ABNAHME AUSSTEHEND**

PDF/Bambini/Turnierbilder Owner-PASS bleiben. P0-Helfer-Fix bleibt. Zentral behoben: globale Design-Regression (Public + Admin + Club). Helfer-UI Design-Finish (scoped) + Spiel zurücksetzen. Details: `HELPER-P0-ABNAHME.md`.

Exact HEAD: `cb74b63e17ae7e2a90bfb65c438e301942c9d2b6`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Immutable Preview: https://vf-l-tournament-2thwzyfk8-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_HmXgQTtZFKc7sM9TnfMnBsU4iXcZ` · Commit `cb74b63` · Preview Ready  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  
(Vercel SSO aktiv — nicht deaktiviert.)

## Owner-Abnahmen

| Thema | Status |
|---|---|
| Admin-PDF Exporte / Matrix 14/14 | **PASS** |
| Bambini-Workflow | **PASS** |
| Turnierbilder | **PASS** |
| Helfer-P0 Crash-Fix | **PASS** (technisch) |
| Public + Admin + Club Design (OS Dark) | **OWNER-PENDING** |
| Helfer-UI Design-Finish | **OWNER-PENDING** |
| Spiel zurücksetzen | **OWNER-PENDING** (Migration **applied**; Prep `RESET-OWNER-ABNAHME-PREP.md`) |

## Owner-Testfokus

1. Öffentliche `/turniere` + Turnierkarten bei OS Dark Mode: ursprüngliches helles Design.
2. Admin Bewerbungen/Dashboard/Turniere: lesbar; Theme/Nav Admin↔Helfer↔Reload: Public/Admin bleiben hell.
3. Helfer-Board Design + Reset (isoliertes Testturnier; Reset-RPC erst nach Migrations-Freigabe).
4. Admin-Schnellsteuerung Reset auf aktivem Spiel (bestehende 7.1G-RPC, falls in DB vorhanden).

## Gate-Checkliste

| # | Gate | Status |
|---|---|---|
| PDF 14/14 | **PASS** |
| Globale Design-Regression Fix | **PASS** |
| CI Exact HEAD `cb74b63` | **PASS** |
| Immutable Preview | **PASS** `dpl_HmXgQTtZFKc7sM9TnfMnBsU4iXcZ` |
| Helper-Reset Preview | **READY** (RPC remote; Owner-Test pending) |
| Owner Design + Reset | **OWNER-PENDING** |
| U7/U15 Fehlstart-Korrektur | **OWNER-PENDING** (nicht auto-reset) |

Kein Merge / kein Prod-Deploy / keine weiteren Migrationen / keine sonstigen Prod-Datenänderungen / kein 7.1.2.
