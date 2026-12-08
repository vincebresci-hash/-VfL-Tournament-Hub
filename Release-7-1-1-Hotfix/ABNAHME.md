# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – OWNER-ABNAHME AUSSTEHEND**

PDF/Bambini/Turnierbilder Owner-PASS bleiben erhalten. P0-Helfer-Fix bleibt. Neu: Helfer-UI Design-Finish + Owner-Wunsch **Spiel zurücksetzen** (siehe `HELPER-P0-ABNAHME.md`).

Exact HEAD / Immutable Preview: siehe `STATUS.md` (nach finalem Push + CI).  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  
(Vercel SSO aktiv — nicht deaktiviert.)

## Owner-Abnahmen

| Thema | Status |
|---|---|
| Admin-PDF Exporte 6/6 | **PASS** |
| Bambini-Workflow | **PASS** |
| Visuelle Abnahme drei Turnierbilder | **PASS** |
| Helfer-P0 Crash-Fix | **TECHNISCHER GO** |
| Helfer-UI Design-Finish | **OWNER-PENDING** |
| Spiel zurücksetzen (Helfer + Admin) | **OWNER-PENDING** |

## Owner-Testfokus (isoliertes Testturnier)

1. Helfer-Board Design (Logos, Live, Upcoming, Bambini ohne Scoring).
2. Live → **Spiel zurücksetzen** (Confirm-Text, Abbrechen, Bestätigen → geplant, kein Auto-Start).
3. Admin-Schnellsteuerung: gleicher Reset auf aktivem Spiel.
4. Beendetes Spiel: kein Helfer-Reset.
5. Fremdes Feld / Widerruf unverändert.

## Gate-Checkliste (Kurz)

| # | Gate | Status |
|---|---|---|
| PDF Matrix 14/14 | **PASS** (bestehend) |
| Bambini + Turnierbilder Owner | **PASS** |
| CI Exact HEAD | **PENDING** |
| Immutable Preview | **PENDING** |
| Owner Design + Reset | **OWNER-PENDING** |

Kein Merge / kein Prod-Deploy / **keine Migration ohne Freigabe** / keine Prod-Datenänderungen / kein 7.1.2.
