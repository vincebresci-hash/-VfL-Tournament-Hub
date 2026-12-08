# Release 7.1.1 Hotfix – Abnahme

**RELEASE 7.1.1 HOTFIX – TECHNISCHER GO – HELFER-OWNER-ABNAHME AUSSTEHEND**

Helfer-P0: siehe `HELPER-P0-ABNAHME.md`. Erster Owner-Helfer-Lauf **FAIL** (Digest `333169255`) – behoben. PDF/Bambini/Turnierbilder Owner-PASS bleiben erhalten. Produktionsfreigabe wartet auf erfolgreiche zweite Helfer-Owner-Abnahme.

Exact HEAD: `2208ebb3cffd9c54fe4aedb62c5be76cfcedceb6`  
Draft-PR: https://github.com/vincebresci-hash/-VfL-Tournament-Hub/pull/151  
Immutable Preview: https://vf-l-tournament-2unik3rcu-briefscan-s-projects.vercel.app  
Vercel Deployment: `dpl_QF6GuynT15odrP9Zs7yMp6mqVA9A` · Commit `2208ebb` · Preview Ready  
Preview (Branch alias): https://vf-l-tournament-hub-git-fix-release-3ca0e1-briefscan-s-projects.vercel.app  
(Vercel SSO aktiv — nicht deaktiviert.)

## Owner-Abnahmen

| Thema | Status |
|---|---|
| Admin-PDF Exporte 6/6 | **PASS** |
| Bambini-Workflow | **PASS** |
| Visuelle Abnahme drei Turnierbilder | **PASS** |
| Helfer-P0 (erster Lauf Desktop/Mobile) | **FAIL** → Fix `4d56b02` |
| Helfer-P0 (technischer Fix + CI Browser-E2E) | **TECHNISCHER GO** |
| Helfer-P0 (zweiter Owner-Lauf) | **OWNER-PENDING** |

## Direkte Owner-Testlinks

Basis: `https://vf-l-tournament-2unik3rcu-briefscan-s-projects.vercel.app`

| Zweck | Pfad |
|---|---|
| Öffentliche Übersicht | `/turniere` |
| U15 KSK (Regression / Crash-Feld nur lesen) | `/turniere/u15-kreissparkassen-next-generation-cup` |
| Admin Steuerung U15 | `/admin/turniere/0ef66a53-46e4-4bdc-a142-c50f81103f9d/steuerung` |
| Helfer-Retest | Admin → **isoliertes Testturnier** → Steuerung → Helfer-Zugänge |

Schreibende Helfer-Tests **nur** isoliertes Testturnier.

## Gate-Checkliste (Kurz)

| # | Gate | Status |
|---|---|---|
| PDF 6/6 + Matrix 14/14 | **PASS** |
| Bambini + Turnierbilder Owner | **PASS** |
| CI Exact HEAD `2208ebb` | **PASS** (inkl. Helper Browser-E2E) |
| Immutable Preview | **PASS** `dpl_QF6GuynT15odrP9Zs7yMp6mqVA9A` |
| Helfer Owner Retest | **OWNER-PENDING** |

Kein Merge / kein Prod-Deploy / keine Migration / keine Prod-Datenänderungen / kein 7.1.2.
